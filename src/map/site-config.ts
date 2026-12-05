// shortcut: Vite base "/"(Vercel 루트 배포) 기준이라 경로를 그대로 돌려준다. 하위 경로에 배포하면 import.meta.env.BASE_URL을 앞에 붙인다.
export const withBasePath = (path: string): string => path;
