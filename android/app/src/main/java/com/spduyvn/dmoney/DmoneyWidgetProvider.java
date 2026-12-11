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

/** Widget màn hình chính: số dư, thu chi hôm nay và nút ghi nhanh. Dữ liệu do app đẩy sang qua WidgetPlugin. */
public class DmoneyWidgetProvider extends AppWidgetProvider {

    static final String PREFS = "dmoney_widget";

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
        views.setTextViewText(R.id.widget_day, prefs.getString("day", "Hôm nay"));
        views.setTextViewText(R.id.widget_balance, hasData ? prefs.getString("balance", "") : "Mở app để cập nhật");
        views.setTextViewText(R.id.widget_income, hasData ? "Thu " + prefs.getString("income", "") : "");
        views.setTextViewText(R.id.widget_expense, hasData ? "Chi " + prefs.getString("expense", "") : "");

        Intent open = new Intent(context, MainActivity.class);
        open.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        views.setOnClickPendingIntent(R.id.widget_root, PendingIntent.getActivity(context, 0, open, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT));

        Intent add = new Intent(Intent.ACTION_VIEW, Uri.parse("com.spduyvn.dmoney://add"), context, MainActivity.class);
        add.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        views.setOnClickPendingIntent(R.id.widget_add, PendingIntent.getActivity(context, 1, add, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT));
        return views;
    }
}
