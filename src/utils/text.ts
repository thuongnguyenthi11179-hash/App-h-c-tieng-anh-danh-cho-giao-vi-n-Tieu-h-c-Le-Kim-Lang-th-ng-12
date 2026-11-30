/**
 * Chuẩn hóa chuỗi để tìm kiếm Tiếng Việt và Tiếng Anh không phân biệt hoa thường và dấu.
 */
export function normalizeSearchText(input: string): string {
  return input
    .toLowerCase()
    .replace(/đ/g, 'd')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}
