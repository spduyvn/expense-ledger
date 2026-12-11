package com.spduyvn.dmoney;

import android.content.Context;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Nhận số liệu đã định dạng từ giao diện web và vẽ lại widget. Chuỗi đã được che sẵn nếu người dùng chọn ẩn số tiền. */
@CapacitorPlugin(name = "DmoneyWidget")
public class WidgetPlugin extends Plugin {

    @PluginMethod
    public void update(PluginCall call) {
        Context context = getContext();
        context.getSharedPreferences(DmoneyWidgetProvider.PREFS, Context.MODE_PRIVATE).edit()
            .putString("day", call.getString("day", "Hôm nay"))
            .putString("balance", call.getString("balance", ""))
            .putString("income", call.getString("income", ""))
            .putString("expense", call.getString("expense", ""))
            .apply();
        DmoneyWidgetProvider.refresh(context);
        call.resolve();
    }
}
