import { useLocation, useNavigate } from 'react-router-dom';

interface SubmenuItem {
  title: string;
  path: string;
}

export function useActiveSubmenu(subMenus: SubmenuItem[]) {
  const location = useLocation();
  const navigate = useNavigate();

  const activePath = subMenus.find(m => {
    if (m.path.includes('?')) {
      const [menuPathname, menuQuery] = m.path.split('?');
      const menuParams = new URLSearchParams(menuQuery);
      const currentParams = new URLSearchParams(location.search);

      if (location.pathname === menuPathname || location.pathname.startsWith(menuPathname + '/')) {
        let allMatch = true;
        menuParams.forEach((value, key) => {
          if (currentParams.get(key) !== value) {
            allMatch = false;
          }
        });
        return allMatch;
      }
      return false;
    }
    // 쿼리 파라미터가 없는 메뉴
    const exactMatch = location.pathname === m.path;
    const prefixMatch = location.pathname.startsWith(m.path + '/');

    if (exactMatch) {
      // 같은 경로의 쿼리 메뉴가 있으면 쿼리 파라미터가 없어야 active
      const hasQuerySibling = subMenus.some(s => s.path.startsWith(`${m.path}?`));
      return !hasQuerySibling || !location.search;
    }
    // 하위 경로면 쿼리 파라미터 상관없이 active
    return prefixMatch;
  })?.path;

  const handleNavigate = (path: string) => {
    navigate(path);
  };

  return {
    activePath,
    handleNavigate,
  };
}
