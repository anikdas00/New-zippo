package com.zipporefilltracker.app;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.os.Handler;
import android.os.Looper;
import android.widget.Toast;
import androidx.core.app.NotificationManagerCompat;
import com.getcapacitor.JSObject;

public class ReminderActionReceiver extends BroadcastReceiver {
    public static final String ACTION_DONE = "com.zipporefilltracker.app.ACTION_REMINDER_DONE";
    public static final String ACTION_SNOOZE = "com.zipporefilltracker.app.ACTION_REMINDER_SNOOZE";
    public static final String EXTRA_NOTIFICATION_ID = "notificationId";
    public static final String EXTRA_TASK_ID = "taskId";
    public static final String EXTRA_WEEK_KEY = "weekKey";
    public static final String EXTRA_FOCUS = "focus";
    public static final String EXTRA_TITLE = "title";

    @Override
    public void onReceive(Context context, Intent intent) {
        if (intent == null || intent.getAction() == null) return;
        String action = intent.getAction();
        int notificationId = intent.getIntExtra(EXTRA_NOTIFICATION_ID, -1);
        String taskId = intent.getStringExtra(EXTRA_TASK_ID);
        String weekKey = intent.getStringExtra(EXTRA_WEEK_KEY);
        String focus = intent.getStringExtra(EXTRA_FOCUS);
        String title = intent.getStringExtra(EXTRA_TITLE);

        if (notificationId > 0) {
            NotificationManagerCompat.from(context).cancel(notificationId);
        }

        long now = System.currentTimeMillis();

        if (ACTION_DONE.equals(action)) {
            ReminderScheduler.cancelWeekReminders(context, weekKey);
            if (taskId != null && !taskId.isEmpty()) {
                ReminderStore.markWeekDone(context, taskId);
            }

            JSObject payload = new JSObject();
            try {
                payload.put("type", "done");
                payload.put("notificationId", notificationId);
                payload.put("taskId", taskId != null ? taskId : "");
                payload.put("weekKey", weekKey != null ? weekKey : "");
                payload.put("focus", focus != null ? focus : "");
                payload.put("title", title != null ? title : "");
                payload.put("completedAtMillis", now);
                payload.put("timestamp", now);
            } catch (Exception ignored) {}

            ReminderStore.enqueuePendingAction(context, payload);
            ZippoRemindersPlugin.notifyActionIfLive(payload);
            showBriefToast(context, "Weekly Zippo service marked done");
        } else if (ACTION_SNOOZE.equals(action)) {
            long snoozedUntil = now + ReminderScheduler.DEFAULT_SNOOZE_MS;
            ReminderScheduler.scheduleSnoozeReminder(
                context,
                taskId,
                weekKey,
                focus,
                ReminderScheduler.DEFAULT_SNOOZE_MS
            );

            JSObject payload = new JSObject();
            try {
                payload.put("type", "snooze");
                payload.put("notificationId", notificationId);
                payload.put("taskId", taskId != null ? taskId : "");
                payload.put("weekKey", weekKey != null ? weekKey : "");
                payload.put("focus", focus != null ? focus : "");
                payload.put("snoozedUntilMillis", snoozedUntil);
                payload.put("timestamp", now);
            } catch (Exception ignored) {}

            ReminderStore.enqueuePendingAction(context, payload);
            ZippoRemindersPlugin.notifyActionIfLive(payload);
            showBriefToast(context, "Zippo reminder snoozed for 3 hours");
        }
    }

    private static void showBriefToast(Context context, String message) {
        try {
            new Handler(Looper.getMainLooper()).post(() ->
                Toast.makeText(context.getApplicationContext(), message, Toast.LENGTH_SHORT).show()
            );
        } catch (Throwable ignored) {}
    }
}
