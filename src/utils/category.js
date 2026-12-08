// Biểu tượng và màu của danh mục, suy từ tên thẻ do người dùng đặt.
const rules = [
  [/ăn|uống|cà ?phê|cafe|coffee/, 'food', '#d9731a'],
  [/di chuyển|xăng|xe|taxi|grab|vé/, 'car', '#2f7dd1'],
  [/giải trí|phim|game|du lịch/, 'play', '#9457d6'],
  [/hoá đơn|hóa đơn|điện|nước|mạng|internet/, 'receipt', '#0f8f8a'],
  [/mua sắm|quần áo|shopping/, 'bag', '#cf4a82'],
  [/sức khoẻ|sức khỏe|thuốc|y tế|khám/, 'heart', '#d64545'],
  [/lương|thưởng|thu nhập|lãi/, 'salary', '#1f8a5b'],
  [/quà|biếu|hiếu hỉ|từ thiện/, 'gift', '#b5642b'],
  [/học|sách|giáo dục/, 'book', '#4f63c8'],
  [/nhà|thuê/, 'house', '#7a6a2c']
]
const palette = ['#2f7dd1', '#9457d6', '#0f8f8a', '#cf4a82', '#d9731a', '#4f63c8']

export function categoryStyle(tag) {
  const name = String(tag || '').toLocaleLowerCase('vi-VN').trim()
  if (!name || name === 'khác' || name === 'không gắn thẻ') return { icon: 'dots', color: '#7d776b' }
  // So theo đầu từ để "ăn" không khớp vào giữa một từ khác như "xăng" hay "văn".
  const padded = ` ${name}`
  const rule = rules.find(([pattern]) => new RegExp(` (?:${pattern.source})(?![\\p{L}])`, 'u').test(padded))
  if (rule) return { icon: rule[1], color: rule[2] }
  const hash = [...name].reduce((total, char) => total + char.codePointAt(0), 0)
  return { icon: 'dots', color: palette[hash % palette.length] }
}

/** Chuyển tiền và điều chỉnh số dư có biểu tượng riêng; khoản thu không gắn thẻ dùng mũi tên vào. */
export function entryStyle(entry) {
  if (entry.entry_type === 'transfer') return { icon: 'transfer', color: '#5f6b7a' }
  if (entry.entry_type === 'adjustment') return { icon: 'adjust', color: '#5f6b7a' }
  if (!entry.tag) return Number(entry.amount) < 0 ? { icon: 'up', color: '#b4572f' } : { icon: 'down', color: '#1f8a5b' }
  return categoryStyle(entry.tag)
}

export const accountIcons = { cash: 'cash', bank: 'bank', wallet: 'wallet' }
