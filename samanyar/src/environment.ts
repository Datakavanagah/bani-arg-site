export const sampleMode=/^\/preview(?:\/|$)/.test(window.location.pathname);
export const apiBase=sampleMode?'/app/api/sample/':'/app/api/';
