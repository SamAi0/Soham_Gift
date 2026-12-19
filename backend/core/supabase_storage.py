import os
import uuid
from io import BytesIO
from PIL import Image, UnidentifiedImageError
from django.core.exceptions import PermissionDenied, ValidationError
from django.core.files.base import ContentFile
from django.core.files.storage import FileSystemStorage, Storage
from django.utils.deconstruct import deconstructible
from core.supabase_client import get_supabase_client

MAX_IMAGE_SIZE_BYTES = 10 * 1024 * 1024  # 10 MB
ALLOWED_IMAGE_FORMATS = {"JPEG", "PNG", "WEBP"}
FORMAT_TO_MIME = {
    "JPEG": "image/jpeg",
    "PNG": "image/png",
    "WEBP": "image/webp",
}


def is_supabase_storage_configured() -> bool:
    """Return True when Supabase URL and service role key are present."""
    return bool(os.getenv("SUPABASE_URL") and os.getenv("SUPABASE_SERVICE_ROLE_KEY"))


def validate_image_file(file_obj) -> tuple[bytes, str, str]:
    """
    Validate file size (<= 10 MB) and actual image content (JPEG, PNG, WebP only)
    using Pillow. Returns (raw_bytes, mime_type, extension).
    """
    if file_obj is None:
        raise ValidationError("No image file provided.")

    if hasattr(file_obj, "size") and file_obj.size is not None and file_obj.size > MAX_IMAGE_SIZE_BYTES:
        raise ValidationError("Image file size must not exceed 10 MB.")

    file_obj.seek(0)
    raw_bytes = file_obj.read()
    file_obj.seek(0)

    if len(raw_bytes) > MAX_IMAGE_SIZE_BYTES:
        raise ValidationError("Image file size must not exceed 10 MB.")

    if not raw_bytes:
        raise ValidationError("Uploaded image file is empty.")

    try:
        with Image.open(BytesIO(raw_bytes)) as img:
            img_format = (img.format or "").upper()
            img.verify()
    except (UnidentifiedImageError, OSError, SyntaxError) as exc:
        raise ValidationError("Invalid or corrupted image file.") from exc

    if img_format not in ALLOWED_IMAGE_FORMATS:
        raise ValidationError("Only JPEG, PNG, and WebP images are allowed.")

    mime_type = FORMAT_TO_MIME[img_format]
    ext = "jpg" if img_format == "JPEG" else img_format.lower()
    return raw_bytes, mime_type, ext


def build_storage_path(prefix: str, user_id: int | None, ext: str) -> str:
    """Build a collision-free, user-scoped storage path."""
    filename = f"{uuid.uuid4().hex}.{ext}"
    clean_prefix = prefix.strip("/")
    if user_id is not None:
        return f"{user_id}/{clean_prefix}/{filename}" if clean_prefix else f"{user_id}/{filename}"
    return f"{clean_prefix}/{filename}" if clean_prefix else filename


def upload_to_supabase(bucket: str, path: str, raw_bytes: bytes, mime_type: str) -> str:
    """Upload bytes to a Supabase Storage bucket and return the stored object path."""
    client = get_supabase_client()
    client.storage.from_(bucket).upload(
        path=path,
        file=raw_bytes,
        file_options={"content-type": mime_type, "upsert": "false"},
    )
    return path


def delete_from_supabase(bucket: str, path: str) -> None:
    """Best-effort delete of an object from Supabase Storage (used for rollback/cleanup)."""
    if not path or not is_supabase_storage_configured():
        return
    try:
        client = get_supabase_client()
        client.storage.from_(bucket).remove([path])
    except Exception:
        pass


def get_public_url(bucket: str, path: str) -> str:
    """Return the public URL for an object in a public Supabase bucket."""
    client = get_supabase_client()
    return client.storage.from_(bucket).get_public_url(path)


def get_signed_url(bucket: str, path: str, expires_in: int = 3600) -> str:
    """Return a short-lived signed URL for an object in a private Supabase bucket."""
    client = get_supabase_client()
    res = client.storage.from_(bucket).create_signed_url(path, expires_in)
    if isinstance(res, dict):
        return res.get("signedURL") or res.get("signedUrl") or ""
    return ""


SB_PREFIX = "sb://"
PUBLIC_PRODUCT_PREFIXES = ("products/", "brands/", "reviews/")
CUSTOMIZER_PREFIXES = ("cart_customizations/", "order_customizations/")
USER_UPLOAD_PREFIXES = ("cart_logos/", "order_logos/", "user_uploads/", "bulk_order_logos/")


def resolve_bucket_for_name(name: str) -> str:
    """Map a Django upload_to path to the appropriate Supabase Storage bucket."""
    clean = name.lstrip("/")
    if clean.startswith(CUSTOMIZER_PREFIXES):
        return "customizer"
    if clean.startswith(USER_UPLOAD_PREFIXES):
        return "user-uploads"
    return "products"


def parse_supabase_name(name: str) -> tuple[str, str] | None:
    """Return (bucket, object_path) if name is a Supabase-backed path, else None."""
    if not name or not name.startswith(SB_PREFIX):
        return None
    rest = name[len(SB_PREFIX):]
    if "/" not in rest:
        return None
    bucket, obj_path = rest.split("/", 1)
    return bucket, obj_path


def _get_legacy_storage():
    """Return Cloudinary storage if configured, otherwise local FileSystemStorage."""
    if os.environ.get("CLOUDINARY_CLOUD_NAME") and os.environ.get("CLOUDINARY_API_KEY") and os.environ.get("CLOUDINARY_API_SECRET"):
        try:
            from cloudinary_storage.storage import MediaCloudinaryStorage
            return MediaCloudinaryStorage()
        except Exception:
            pass
    return FileSystemStorage()


def upload_user_scoped_file(file_obj, bucket: str, prefix: str, user_id: int) -> str:
    """Validate and upload a file to a user-scoped path (<user_id>/<prefix>/<uuid>.<ext>)."""
    raw_bytes, mime_type, ext = validate_image_file(file_obj)
    obj_path = build_storage_path(prefix=prefix, user_id=user_id, ext=ext)
    upload_to_supabase(bucket=bucket, path=obj_path, raw_bytes=raw_bytes, mime_type=mime_type)
    return f"{SB_PREFIX}{bucket}/{obj_path}"


def get_owned_signed_url(stored_name: str, requesting_user, owner_user_id: int, expires_in: int = 3600) -> str:
    """
    Generate a short-lived signed URL only after verifying that requesting_user
    owns the resource (or is staff).
    """
    if not requesting_user or not requesting_user.is_authenticated:
        raise PermissionDenied("Authentication required to access private files.")
    if not requesting_user.is_staff and requesting_user.id != owner_user_id:
        raise PermissionDenied("You do not have permission to access this file.")

    parsed = parse_supabase_name(stored_name)
    if not parsed:
        return _get_legacy_storage().url(stored_name)
    bucket, obj_path = parsed
    if bucket == "products":
        return get_public_url(bucket, obj_path)
    return get_signed_url(bucket, obj_path, expires_in=expires_in)


@deconstructible
class SupabaseMediaStorage(Storage):
    """
    Django Storage backend that stores new uploads in Supabase Storage
    while preserving existing local/Cloudinary media URLs.
    """

    def __init__(self):
        self._fallback = _get_legacy_storage()

    def _open(self, name, mode="rb"):
        parsed = parse_supabase_name(name)
        if parsed:
            bucket, obj_path = parsed
            client = get_supabase_client()
            data = client.storage.from_(bucket).download(obj_path)
            return ContentFile(data, name=name)
        return self._fallback._open(name, mode=mode)

    def _save(self, name, content):
        if not is_supabase_storage_configured():
            return self._fallback._save(name, content)

        prefix = os.path.dirname(name).strip("/")
        if prefix.startswith(("cart_logos", "order_logos")):
            ext = os.path.splitext(name)[1].lstrip(".").lower() or "bin"
            logo_mime_map = {
                "png": "image/png",
                "jpg": "image/jpeg",
                "jpeg": "image/jpeg",
                "webp": "image/webp",
                "gif": "image/gif",
                "svg": "image/svg+xml",
                "pdf": "application/pdf",
                "ai": "application/postscript",
                "eps": "application/postscript",
                "heic": "image/heic",
                "heif": "image/heif",
            }
            if ext not in logo_mime_map:
                raise ValidationError(f"Unsupported logo file format '.{ext}'.")
            content.seek(0)
            raw_bytes = content.read()
            content.seek(0)
            if not raw_bytes:
                raise ValidationError("Uploaded logo file is empty.")
            if len(raw_bytes) > MAX_IMAGE_SIZE_BYTES:
                raise ValidationError("Logo file size must not exceed 10 MB.")
            mime_type = logo_mime_map[ext]
        else:
            raw_bytes, mime_type, ext = validate_image_file(content)
        bucket = resolve_bucket_for_name(name)
        obj_path = build_storage_path(prefix=prefix, user_id=None, ext=ext)
        upload_to_supabase(bucket=bucket, path=obj_path, raw_bytes=raw_bytes, mime_type=mime_type)
        return f"{SB_PREFIX}{bucket}/{obj_path}"

    def delete(self, name):
        parsed = parse_supabase_name(name)
        if parsed:
            bucket, obj_path = parsed
            delete_from_supabase(bucket, obj_path)
            return
        self._fallback.delete(name)

    def exists(self, name):
        if parse_supabase_name(name):
            return False
        return self._fallback.exists(name)

    def url(self, name):
        parsed = parse_supabase_name(name)
        if parsed:
            bucket, obj_path = parsed
            if bucket == "products":
                return get_public_url(bucket, obj_path)
            return get_signed_url(bucket, obj_path, expires_in=3600)
        return self._fallback.url(name)
