import { ref } from 'vue'
import { addTags, deleteTag, updateTag } from './repository'

function normalizeName(value) {
  return String(value ?? '').toLocaleLowerCase('vi-VN').trim()
}

export function useTags({ ledger, notifications, selectedTag, confirm = (message) => window.confirm(message) }) {
  const { tags } = ledger
  const { error, notifyError, notifySuccess } = notifications

  const tagModalOpen = ref(false)
  const tagInput = ref('')
  const editingTagId = ref(null)
  const editingTagName = ref('')

  function openTagModal() {
    error.value = ''
    tagInput.value = ''
    editingTagId.value = null
    editingTagName.value = ''
    tagModalOpen.value = true
  }

  function closeTagModal() {
    tagModalOpen.value = false
    tagInput.value = ''
    editingTagId.value = null
    editingTagName.value = ''
  }

  function startTagEdit(tag) {
    editingTagId.value = tag.id
    editingTagName.value = tag.name
  }

  function cancelTagEdit() {
    editingTagId.value = null
    editingTagName.value = ''
  }

  function validateTagName(name, excludeId = null) {
    const trimmedName = name.trim()
    if (!trimmedName) {
      notifyError('Nhập tên thẻ')
      return null
    }
    if (tags.value.some((tag) => tag.id !== excludeId && normalizeName(tag.name) === normalizeName(trimmedName))) {
      notifyError('Thẻ này đã tồn tại')
      return null
    }
    return trimmedName
  }

  async function submitTag() {
    const name = validateTagName(tagInput.value)
    if (!name) return
    error.value = ''
    try {
      const createdTags = await addTags([name])
      tags.value = [...tags.value, ...createdTags].sort((a, b) => a.name.localeCompare(b.name, 'vi'))
      tagInput.value = ''
      notifySuccess('Đã thêm thẻ')
    } catch (e) {
      notifyError('Không thể thêm thẻ. Thử lại.')
    }
  }

  async function saveTag(tag) {
    const name = validateTagName(editingTagName.value, tag.id)
    if (!name) return
    error.value = ''
    try {
      const updatedTag = await updateTag(tag.id, name)
      const oldName = tag.name
      tags.value = tags.value.map((item) => item.id === updatedTag.id ? updatedTag : item)
        .sort((a, b) => a.name.localeCompare(b.name, 'vi'))
      if (selectedTag.value === oldName) selectedTag.value = updatedTag.name
      cancelTagEdit()
      notifySuccess('Đã sửa thẻ')
    } catch (e) {
      notifyError('Không thể sửa thẻ. Thử lại.')
    }
  }

  async function removeTag(tag) {
    if (!await confirm(`Xoá thẻ “${tag.name}”? Các giao dịch đã ghi vẫn giữ nguyên tên thẻ.`)) return
    error.value = ''
    try {
      await deleteTag(tag.id)
      tags.value = tags.value.filter((item) => item.id !== tag.id)
      if (selectedTag.value === tag.name) selectedTag.value = null
      if (editingTagId.value === tag.id) cancelTagEdit()
      notifySuccess('Đã xoá thẻ')
    } catch (e) {
      notifyError('Không thể xoá thẻ. Thử lại.')
    }
  }

  return { tagModalOpen, tagInput, editingTagId, editingTagName, openTagModal, closeTagModal, startTagEdit, cancelTagEdit, submitTag, saveTag, removeTag }
}
