import { useLocation } from 'react-router-dom';

export function useIsCustomizeView() {
  const { pathname, search } = useLocation();
  return pathname.includes('/customize') || new URLSearchParams(search).get('customize') === '1';
}
