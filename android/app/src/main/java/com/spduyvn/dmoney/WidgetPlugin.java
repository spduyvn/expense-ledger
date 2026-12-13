package com.spduyvn.dmoney;

import android.content.Context;
import android.content.SharedPreferences;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Nhận số liệu đã định dạng từ giao diện web và vẽ lại widget. Mục được ẩn riêng đã được che sẵn. */
@CapacitorPlugin(name = "DmoneyWidget")
public class WidgetPlugin extends Plugin {

    private static final String[] TEXT_KEYS = { "day", "balance", "cash", "bank", "wallet", "income", "expense", "net", "month", "monthExpense", "monthNet" };

    @PluginMethod
    public void update(PluginCall call) {
        Context context = getContext();
        SharedPreferences prefs = context.getSharedPreferences(DmoneyWidgetProvider.PREFS, Context.MODE_PRIVATE);
        SharedPreferences.Editor editor = prefs.edit();
        for (String key : TEXT_KEYS) editor.putString(key, call.getString(key, ""));
        editor.putBoolean("netNegative", Boolean.TRUE.equals(call.getBoolean("netNegative", false)));

        // Công tắc "Ẩn số dư" trong app chỉ ghi đè nút con mắt của widget khi nó vừa đổi.
        boolean appHidden = Boolean.TRUE.equals(call.getBoolean("hidden", false));
        if (!prefs.contains("appHidden") || prefs.getBoolean("appHidden", false) != appHidden) {
            editor.putBoolean("appHidden", appHidden).putBoolean("hidden", appHidden);
        }
        editor.apply();
        DmoneyWidgetProvider.refresh(context);
        call.resolve();
    }
}
