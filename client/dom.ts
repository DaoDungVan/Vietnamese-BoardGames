// Lấy phần tử theo id; các id được khai báo trong views/index.ejs.
export function $<T extends HTMLElement = HTMLElement>(id: string): T {
  const element = document.getElementById(id);
  if (!element) throw new Error(`Thiếu phần tử #${id}`);
  return element as T;
}
