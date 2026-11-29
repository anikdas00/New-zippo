package com.zipporefilltracker.app;

import android.content.Intent;
import com.getcapacitor.Bridge;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginHandle;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.List;
import org.json.JSONArray;
import org.json.JSONObject;

@CapacitorPlugin(name = "ZippoReminders")
public class ZippoRemindersPlugin extends Plugin {
    private static Bridge staticBridge;

    @Override
    public void load() {
        super.load();
        staticBridge = bridge;
        ReminderStore.ensureNotificationChannel(getContext());
    }

    @Override
    protected void handleOnNewIntent(Intent intent) {
        super.handleOnNewIntent(intent);
        if (intent == null) return;
        String view = intent.getStringExtra("zippoOpenView");
        if (view != null && !view.isEmpty()) {
            ReminderStore.setPendingOpenView(getContext(), view);
            JSObject event = new JSObject();
            event.put("view", view);
            notifyListeners("reminderOpenView", event, true);
        }
    }

    @PluginMethod
    public void scheduleWeekly(PluginCall call) {
        JSArray notifications = call.getArray("notifications");
        if (notifications == null) {
            call.reject("Missing notifications array");
            return;
        }
        boolean allowExact = Boolean.TRUE.equals(call.getBoolean("allowExact", true));
        JSONArray items = new JSONArray();
        for (int i = 0; i < notifications.length(); i++) {
            JSONObject obj = notifications.optJSONObject(i);
            if (obj != null) {
                items.put(obj);
            }
        }
        ReminderScheduler.ScheduleOutcome outcome = ReminderScheduler.scheduleWeeklyBatch(
            getContext(),
            items,
            allowExact
        );
        JSObject result = new JSObject();
        result.put("scheduledCount", outcome.scheduledCount);
        result.put("usedInexactFallback", outcome.usedInexactFallback);
        result.put("exactAllowed", ReminderStore.canScheduleExactAlarms(getContext()));
        call.resolve(result);
    }

    @PluginMethod
    public void scheduleTest(PluginCall call) {
        boolean allowExact = Boolean.TRUE.equals(call.getBoolean("allowExact", true));
        Integer rawDelay = call.getInt("delayMs", 3000);
        long delayMs = rawDelay != null ? rawDelay.longValue() : 3000L;
        ReminderScheduler.scheduleTestNotification(getContext(), delayMs, allowExact);
        JSObject result = new JSObject();
        result.put("exactAllowed", ReminderStore.canScheduleExactAlarms(getContext()));
        result.put("usedInexactFallback", !ReminderStore.canScheduleExactAlarms(getContext()));
        call.resolve(result);
    }

    @PluginMethod
    public void scheduleSnooze(PluginCall call) {
        String taskId = call.getString("taskId", "");
        String weekKey = call.getString("weekKey", "");
        String focus = call.getString("focus", "");
        Integer rawDelay = call.getInt("delayMs", (int) ReminderScheduler.DEFAULT_SNOOZE_MS);
        long delayMs = rawDelay != null ? rawDelay.longValue() : ReminderScheduler.DEFAULT_SNOOZE_MS;
        ReminderScheduler.scheduleSnoozeReminder(getContext(), taskId, weekKey, focus, delayMs);
        call.resolve();
    }

    @PluginMethod
    public void cancelAllWeekly(PluginCall call) {
        ReminderScheduler.cancelAllWeekly(getContext(), false);
        call.resolve();
    }

    @PluginMethod
    public void cancelWeek(PluginCall call) {
        String weekKey = call.getString("weekKey", "");
        String taskId = call.getString("taskId", "");
        if (weekKey != null && !weekKey.isEmpty()) {
            ReminderScheduler.cancelWeekReminders(getContext(), weekKey);
        }
        if (taskId != null && !taskId.isEmpty()) {
            ReminderStore.markWeekDone(getContext(), taskId);
        }
        call.resolve();
    }

    @PluginMethod
    public void unmarkWeekDone(PluginCall call) {
        String weekKey = call.getString("weekKey", "");
        String taskId = call.getString("taskId", "");
        if (weekKey != null && !weekKey.isEmpty()) {
            ReminderStore.unmarkWeekDone(getContext(), weekKey);
        }
        if (taskId != null && !taskId.isEmpty()) {
            ReminderStore.unmarkWeekDone(getContext(), taskId);
        }
        call.resolve();
    }

    @PluginMethod
    public void getPending(PluginCall call) {
        List<JSONObject> sorted = ReminderScheduler.getPendingSorted(getContext());
        JSArray arr = new JSArray();
        for (JSONObject item : sorted) {
            arr.put(item);
        }
        JSObject result = new JSObject();
        result.put("notifications", arr);
        result.put("exactAllowed", ReminderStore.canScheduleExactAlarms(getContext()));
        call.resolve(result);
    }

    @PluginMethod
    public void drainPendingActions(PluginCall call) {
        JSONArray pending = ReminderStore.drainPendingActions(getContext());
        JSArray arr = new JSArray();
        for (int i = 0; i < pending.length(); i++) {
            JSONObject obj = pending.optJSONObject(i);
            if (obj != null) {
                arr.put(obj);
            }
        }
        JSObject result = new JSObject();
        result.put("actions", arr);
        call.resolve(result);
    }

    @PluginMethod
    public void consumeInitialOpenView(PluginCall call) {
        String view = ReminderStore.consumePendingOpenView(getContext());
        JSObject result = new JSObject();
        result.put("view", view != null ? view : "");
        call.resolve(result);
    }

    public void dispatchActionEvent(JSObject payload) {
        notifyListeners("reminderActionPerformed", payload, true);
    }

    public static void notifyActionIfLive(JSObject payload) {
        Bridge bridge = staticBridge;
        if (bridge == null || bridge.getWebView() == null) return;
        PluginHandle handle = bridge.getPlugin("ZippoReminders");
        if (handle == null) return;
        Plugin instance = handle.getInstance();
        if (instance instanceof ZippoRemindersPlugin) {
            ((ZippoRemindersPlugin) instance).dispatchActionEvent(payload);
        }
    }
}
