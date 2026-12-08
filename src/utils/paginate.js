/**
 * Tải hết các dòng của một truy vấn, kể cả khi server trả ít hơn pageSize mỗi lần.
 * fetchPage(from, to) trả về { data, error, count } như Supabase.
 */
export async function fetchAllRows(fetchPage, pageSize = 1000) {
  const rowsById = new Map()
  let offset = 0

  for (;;) {
    const { data, error, count } = await fetchPage(offset, offset + pageSize - 1)
    if (error) throw error
    // Gộp theo id: dòng mới thêm giữa hai lần tải có thể đẩy một dòng sang trang sau.
    for (const row of data) rowsById.set(row.id, row)
    offset += data.length
    if (!data.length || (count != null && offset >= count)) return [...rowsById.values()]
  }
}
