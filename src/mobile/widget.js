import { Capacitor, registerPlugin } from '@capacitor/core'

// Plugin riêng của app, xem android/app/src/main/java/com/spduyvn/dmoney/WidgetPlugin.java.
const DmoneyWidget = registerPlugin('DmoneyWidget')

export const widgetSupported = Capacitor.isNativePlatform()

/** Đẩy số liệu đã định dạng sang widget; lỗi widget không được làm hỏng app. */
export async function updateWidget(data) {
  if (!widgetSupported) return
  try {
    await DmoneyWidget.update(data)
  } catch { /* máy chưa có widget hoặc bản app cũ chưa có plugin */ }
}
