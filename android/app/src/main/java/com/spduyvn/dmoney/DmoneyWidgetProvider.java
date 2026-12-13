package com.spduyvn.dmoney;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.widget.RemoteViews;

/**
 * Widget màn hình chính: số dư, từng nguồn tiền, thu/chi/net hôm nay, chi và net tháng, nút ẩn hiện và ghi nhanh.
 * Dữ liệu do app đẩy sang qua WidgetPlugin.
 */
public class DmoneyWidgetProvider extends AppWidgetProvider {

    static final String PREFS = "dmoney_widget";
    private static final String ACTION_TOGGLE = "com.spduyvn.dmoney.widget.TOGGLE";
    private static final String MASK = "••••••";
    private static final int WHITE = 0xFFFFFFFF;
    private static final int GREEN = 0xFF7FE3B5;
    private static final int RED = 0xFFFFB4A5;

    @Override
    public void onReceive(Context context, Intent intent) {
        if (ACTION_TOGGLE.equals(intent.getAction())) {
            SharedPreferences prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
            prefs.edit().putBoolean("hidden", !prefs.getBoolean("hidden", false)).apply();
            refresh(context);
            return;
        }
        super.onReceive(context, intent);
    }

    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        for (int id : ids) manager.updateAppWidget(id, build(context));
    }

    /** Vẽ lại mọi widget đang có trên màn hình. */
    static void refresh(Context context) {
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        int[] ids = manager.getAppWidgetIds(new ComponentName(context, DmoneyWidgetProvider.class));
        for (int id : ids) manager.updateAppWidget(id, build(context));
    }

    private static RemoteViews build(Context context) {
        SharedPreferences prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_dmoney);
        boolean hasData = prefs.contains("balance");
        boolean hidden = prefs.getBoolean("hidden", false);

        String day = prefs.getString("day", "");
        views.setTextViewText(R.id.widget_day, day.isEmpty() ? "DMoney" : "DMoney · " + day);
        views.setImageViewResource(R.id.widget_toggle, hidden ? R.drawable.ic_widget_eye_off : R.drawable.ic_widget_eye);

        if (hasData) {
            views.setTextViewText(R.id.widget_balance, value(prefs, "balance", hidden));
            views.setTextViewText(R.id.widget_accounts, "Tiền mặt " + value(prefs, "cash", hidden)
                + "  ·  TK " + value(prefs, "bank", hidden) + "  ·  Ví " + value(prefs, "wallet", hidden));
            views.setTextViewText(R.id.widget_income, value(prefs, "income", hidden));
            views.setTextViewText(R.id.widget_expense, value(prefs, "expense", hidden));
            views.setTextViewText(R.id.widget_net, value(prefs, "net", hidden));
            views.setTextColor(R.id.widget_net, hidden ? WHITE : prefs.getBoolean("netNegative", false) ? RED : GREEN);
            views.setTextViewText(R.id.widget_month, prefs.getString("month", "Tháng này") + ": chi "
                + value(prefs, "monthExpense", hidden) + "  ·  net " + value(prefs, "monthNet", hidden));
        } else {
            views.setTextViewText(R.id.widget_balance, "Mở app để cập nhật");
        }

        Intent open = new Intent(context, MainActivity.class);
        open.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        views.setOnClickPendingIntent(R.id.widget_root, PendingIntent.getActivity(context, 0, open, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT));

        Intent add = new Intent(Intent.ACTION_VIEW, Uri.parse("com.spduyvn.dmoney://add"), context, MainActivity.class);
        add.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        views.setOnClickPendingIntent(R.id.widget_add, PendingIntent.getActivity(context, 1, add, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT));

        Intent toggle = new Intent(context, DmoneyWidgetProvider.class).setAction(ACTION_TOGGLE);
        views.setOnClickPendingIntent(R.id.widget_toggle, PendingIntent.getBroadcast(context, 2, toggle, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT));
        return views;
    }

    private static String value(SharedPreferences prefs, String key, boolean hidden) {
        return hidden ? MASK : prefs.getString(key, "");
    }
}
