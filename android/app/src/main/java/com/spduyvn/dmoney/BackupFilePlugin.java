package com.spduyvn.dmoney;

import android.app.Activity;
import android.content.Intent;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

/** Lưu file sao lưu vào nơi người dùng chọn bằng trình chọn tệp của hệ thống, không cần xin quyền. */
@CapacitorPlugin(name = "BackupFile")
public class BackupFilePlugin extends Plugin {

    // Nội dung gửi riêng để không bị đưa vào instance state khi mở trình chọn tệp (giới hạn dung lượng).
    private String content;

    @PluginMethod
    public void prepare(PluginCall call) {
        content = call.getString("content");
        call.resolve();
    }

    @PluginMethod
    public void save(PluginCall call) {
        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType(call.getString("mime", "application/json"));
        intent.putExtra(Intent.EXTRA_TITLE, call.getString("name", "dmoney.json"));
        startActivityForResult(call, intent, "onTargetPicked");
    }

    @ActivityCallback
    private void onTargetPicked(PluginCall call, ActivityResult result) {
        if (call == null) return;
        Intent data = result.getData();
        if (result.getResultCode() != Activity.RESULT_OK || data == null || data.getData() == null) {
            call.resolve(new JSObject().put("saved", false));
            return;
        }
        if (content == null) {
            call.reject("Mất nội dung cần lưu, hãy xuất lại");
            return;
        }
        try (OutputStream output = getContext().getContentResolver().openOutputStream(data.getData(), "wt")) {
            output.write(content.getBytes(StandardCharsets.UTF_8));
        } catch (Exception e) {
            call.reject("Không ghi được file", e);
            return;
        }
        content = null;
        call.resolve(new JSObject().put("saved", true));
    }
}
