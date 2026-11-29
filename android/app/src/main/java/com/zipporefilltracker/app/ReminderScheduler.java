package com.zipporefilltracker.app;

import android.Manifest;
import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.os.Build;
import android.util.Log;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.content.ContextCompat;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.List;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

public final class ReminderScheduler {
    private static final String TAG = "ZippoReminders";
    public static final int SNOOZE_NOTIFICATION_ID = 1901;
    public static final long DEFAULT_SNOOZE_MS = 3L * 60L * 60L * 1000L; // 3 hours
    private static final long MAX_CATCHUP_WINDOW_MS = 12L * 60L * 60L * 1000L; // 12 hours

    private ReminderScheduler() {}

    public static class ScheduleOutcome {
        public int scheduledCount;
        public boolean usedInexactFallback;
    }

    public static ScheduleOutcome scheduleWeeklyBatch(
        Context context,
        JSONArray incomingItems,
        boolean allowExact
    ) {
        ReminderStore.ensureNotificationChannel(context);
        ReminderStore.setLastAllowExact(context, allowExact);

        // Cancel existing non-snooze alarms first cleanly
        cancelAllWeekly(context, true);

        long now = System.currentTimeMillis();
        JSONArray currentStore = ReminderStore.getScheduledItems(context);
        JSONArray nextStore = new JSONArray();

        // Preserve still-valid future snooze reminder if present
        for (int i = 0; i < currentStore.length(); i++) {
            JSONObject existing = currentStore.optJSONObject(i);
            if (existing == null) continue;
            if ("snooze".equals(existing.optString("reminderType")) &&
                !existing.optBoolean("delivered", false) &&
                existing.optLong("triggerAtMillis", 0L) > now + 1000L &&
                !ReminderStore.isWeekDone(context, existing.optString("weekKey", ""))
            ) {
                nextStore.put(existing);
            }
        }

        boolean canExact = allowExact && ReminderStore.canScheduleExactAlarms(context);
        boolean usedInexactFallback = false;
        int scheduledCount = 0;

        for (int i = 0; i < incomingItems.length(); i++) {
            JSONObject raw = incomingItems.optJSONObject(i);
            if (raw == null) continue;
            int id = raw.optInt("id", -1);
            long triggerAt = raw.optLong("triggerAtMillis", 0L);
            String weekKey = raw.optString("weekKey", "");
            if (id <= 0 || triggerAt <= now + 1000L) continue;
            if (ReminderStore.isWeekDone(context, weekKey)) continue;

            JSONObject item = copyJson(raw);
            try {
                item.put("delivered", false);
                boolean armedExact = armAlarm(context, item, canExact);
                item.put("isExact", armedExact);
                if (!armedExact) {
                    usedInexactFallback = true;
                }
                nextStore.put(item);
                scheduledCount++;
            } catch (JSONException e) {
                Log.w(TAG, "Failed preparing reminder item", e);
            }
        }

        ReminderStore.saveScheduledItems(context, nextStore);

        ScheduleOutcome outcome = new ScheduleOutcome();
        outcome.scheduledCount = scheduledCount;
        outcome.usedInexactFallback = usedInexactFallback || !canExact;
        return outcome;
    }

    public static void scheduleTestNotification(Context context, long delayMs, boolean allowExact) {
        ReminderStore.ensureNotificationChannel(context);
        JSONObject testItem = new JSONObject();
        long triggerAt = System.currentTimeMillis() + Math.max(1000L, delayMs);
        try {
            testItem.put("id", 99999);
            testItem.put("title", "⛽ Zippo Refill Tracker");
            testItem.put("body", "Test tune-up reminder: Time to inspect flint, wick, and fuel level!");
            testItem.put("triggerAtMillis", triggerAt);
            testItem.put("weekKey", "");
            testItem.put("taskId", "");
            testItem.put("focus", "test reminder");
            testItem.put("reminderType", "test");
            testItem.put("isTest", true);
            testItem.put("delivered", false);
        } catch (JSONException ignored) {}

        boolean canExact = allowExact && ReminderStore.canScheduleExactAlarms(context);
        armAlarm(context, testItem, canExact);
    }

    public static void scheduleSnoozeReminder(
        Context context,
        String taskId,
        String weekKey,
        String focus,
        long snoozeDelayMs
    ) {
        ReminderStore.ensureNotificationChannel(context);
        long delay = snoozeDelayMs > 0 ? snoozeDelayMs : DEFAULT_SNOOZE_MS;
        long triggerAt = System.currentTimeMillis() + delay;

        JSONObject item = new JSONObject();
        try {
            item.put("id", SNOOZE_NOTIFICATION_ID);
            item.put("title", "Zippo Service (Snoozed)");
            String focusText = (focus != null && !focus.isEmpty()) ? " This week: " + focus : "";
            item.put("body", "⏰ Snoozed reminder: Zippo service is still pending." + focusText);
            item.put("triggerAtMillis", triggerAt);
            item.put("taskId", taskId != null ? taskId : "");
            item.put("weekKey", weekKey != null ? weekKey : "");
            item.put("focus", focus != null ? focus : "");
            item.put("reminderType", "snooze");
            item.put("isTest", false);
            item.put("delivered", false);
        } catch (JSONException ignored) {}

        boolean canExact = ReminderStore.getLastAllowExact(context) && ReminderStore.canScheduleExactAlarms(context);
        boolean armedExact = armAlarm(context, item, canExact);
        try {
            item.put("isExact", armedExact);
        } catch (JSONException ignored) {}

        JSONArray store = ReminderStore.getScheduledItems(context);
        JSONArray updated = new JSONArray();
        for (int i = 0; i < store.length(); i++) {
            JSONObject existing = store.optJSONObject(i);
            if (existing == null) continue;
            if (existing.optInt("id", -1) != SNOOZE_NOTIFICATION_ID) {
                updated.put(existing);
            }
        }
        updated.put(item);
        ReminderStore.saveScheduledItems(context, updated);
    }

    public static void cancelAllWeekly(Context context, boolean keepValidSnooze) {
        JSONArray store = ReminderStore.getScheduledItems(context);
        JSONArray kept = new JSONArray();
        long now = System.currentTimeMillis();

        for (int i = 0; i < store.length(); i++) {
            JSONObject item = store.optJSONObject(i);
            if (item == null) continue;
            int id = item.optInt("id", -1);
            boolean isSnooze = "snooze".equals(item.optString("reminderType"));
            if (keepValidSnooze && isSnooze && !item.optBoolean("delivered", false) && item.optLong("triggerAtMillis", 0L) > now + 1000L) {
                kept.put(item);
                continue;
            }
            if (id > 0) {
                cancelAlarmById(context, id);
                NotificationManagerCompat.from(context).cancel(id);
            }
        }
        ReminderStore.saveScheduledItems(context, kept);
    }

    public static void cancelWeekReminders(Context context, String weekKey) {
        if (weekKey == null || weekKey.isEmpty()) return;
        ReminderStore.markWeekDone(context, weekKey);

        JSONArray store = ReminderStore.getScheduledItems(context);
        JSONArray kept = new JSONArray();

        for (int i = 0; i < store.length(); i++) {
            JSONObject item = store.optJSONObject(i);
            if (item == null) continue;
            String itemWeek = item.optString("weekKey", "");
            int id = item.optInt("id", -1);
            if (weekKey.equals(itemWeek)) {
                if (id > 0) {
                    cancelAlarmById(context, id);
                    NotificationManagerCompat.from(context).cancel(id);
                }
            } else {
                kept.put(item);
            }
        }
        ReminderStore.saveScheduledItems(context, kept);
    }

    public static void restoreAllAfterBootOrUpdate(Context context, boolean allowCatchup) {
        ReminderStore.ensureNotificationChannel(context);
        JSONArray store = ReminderStore.getScheduledItems(context);
        if (store.length() == 0) return;

        long now = System.currentTimeMillis();
        boolean canExact = ReminderStore.getLastAllowExact(context) && ReminderStore.canScheduleExactAlarms(context);
        JSONArray updated = new JSONArray();

        for (int i = 0; i < store.length(); i++) {
            JSONObject item = store.optJSONObject(i);
            if (item == null) continue;

            int id = item.optInt("id", -1);
            long triggerAt = item.optLong("triggerAtMillis", 0L);
            String weekKey = item.optString("weekKey", "");
            boolean delivered = item.optBoolean("delivered", false);

            if (id <= 0) continue;
            if (ReminderStore.isWeekDone(context, weekKey)) {
                cancelAlarmById(context, id);
                continue;
            }
            if (delivered) {
                continue;
            }

            if (triggerAt > now + 1000L) {
                boolean armedExact = armAlarm(context, item, canExact);
                try {
                    item.put("isExact", armedExact);
                } catch (JSONException ignored) {}
                updated.put(item);
            } else if (allowCatchup && (now - triggerAt) <= MAX_CATCHUP_WINDOW_MS) {
                // Missed during reboot/app-update window: fire catch-up once cleanly
                postNotificationFromJson(context, item);
                try {
                    item.put("delivered", true);
                } catch (JSONException ignored) {}
                updated.put(item);
            }
        }

        ReminderStore.saveScheduledItems(context, updated);
    }

    public static List<JSONObject> getPendingSorted(Context context) {
        long now = System.currentTimeMillis();
        JSONArray store = ReminderStore.getScheduledItems(context);
        List<JSONObject> result = new ArrayList<>();

        for (int i = 0; i < store.length(); i++) {
            JSONObject item = store.optJSONObject(i);
            if (item == null) continue;
            if (item.optBoolean("delivered", false)) continue;
            if (item.optLong("triggerAtMillis", 0L) <= now) continue;
            if (ReminderStore.isWeekDone(context, item.optString("weekKey", ""))) continue;
            result.add(item);
        }

        Collections.sort(
            result,
            new Comparator<JSONObject>() {
                @Override
                public int compare(JSONObject a, JSONObject b) {
                    return Long.compare(a.optLong("triggerAtMillis", 0L), b.optLong("triggerAtMillis", 0L));
                }
            }
        );
        return result;
    }

    public static void markDelivered(Context context, int id) {
        JSONArray store = ReminderStore.getScheduledItems(context);
        boolean changed = false;
        for (int i = 0; i < store.length(); i++) {
            JSONObject item = store.optJSONObject(i);
            if (item != null && item.optInt("id", -1) == id) {
                try {
                    item.put("delivered", true);
                    changed = true;
                } catch (JSONException ignored) {}
            }
        }
        if (changed) {
            ReminderStore.saveScheduledItems(context, store);
        }
    }

    public static void postNotificationFromJson(Context context, JSONObject item) {
        ReminderStore.ensureNotificationChannel(context);

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            if (ContextCompat.checkSelfPermission(context, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
                return;
            }
        }
        NotificationManagerCompat nm = NotificationManagerCompat.from(context);
        if (!nm.areNotificationsEnabled()) {
            return;
        }

        int id = item.optInt("id", 1001);
        String title = item.optString("title", "Zippo Service");
        String body = item.optString("body", "Time for your weekly Zippo lighter tune-up.");
        String taskId = item.optString("taskId", "");
        String weekKey = item.optString("weekKey", "");
        String focus = item.optString("focus", "");
        boolean isTest = item.optBoolean("isTest", false);

        Intent openIntent = new Intent(context, MainActivity.class);
        openIntent.setAction(Intent.ACTION_MAIN);
        openIntent.addCategory(Intent.CATEGORY_LAUNCHER);
        openIntent.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_NEW_TASK);
        if (!isTest) {
            openIntent.putExtra("zippoOpenView", "service");
        }

        int piFlags = PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE;
        PendingIntent contentPendingIntent = PendingIntent.getActivity(context, id, openIntent, piFlags);

        NotificationCompat.Builder builder = new NotificationCompat.Builder(context, ReminderStore.SERVICE_CHANNEL_ID)
            .setSmallIcon(R.drawable.ic_notification_flame)
            .setColor(Color.parseColor("#f59e0b"))
            .setContentTitle(title)
            .setContentText(body)
            .setStyle(new NotificationCompat.BigTextStyle().bigText(body))
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setCategory(NotificationCompat.CATEGORY_REMINDER)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setAutoCancel(true)
            .setOnlyAlertOnce(true)
            .setDefaults(NotificationCompat.DEFAULT_ALL)
            .setContentIntent(contentPendingIntent);

        if (!isTest) {
            Intent doneIntent = new Intent(context, ReminderActionReceiver.class);
            doneIntent.setAction(ReminderActionReceiver.ACTION_DONE);
            doneIntent.putExtra(ReminderActionReceiver.EXTRA_NOTIFICATION_ID, id);
            doneIntent.putExtra(ReminderActionReceiver.EXTRA_TASK_ID, taskId);
            doneIntent.putExtra(ReminderActionReceiver.EXTRA_WEEK_KEY, weekKey);
            doneIntent.putExtra(ReminderActionReceiver.EXTRA_FOCUS, focus);
            doneIntent.putExtra(ReminderActionReceiver.EXTRA_TITLE, title);
            PendingIntent donePi = PendingIntent.getBroadcast(context, id * 10 + 1, doneIntent, piFlags);
            builder.addAction(0, "Done", donePi);

            Intent snoozeIntent = new Intent(context, ReminderActionReceiver.class);
            snoozeIntent.setAction(ReminderActionReceiver.ACTION_SNOOZE);
            snoozeIntent.putExtra(ReminderActionReceiver.EXTRA_NOTIFICATION_ID, id);
            snoozeIntent.putExtra(ReminderActionReceiver.EXTRA_TASK_ID, taskId);
            snoozeIntent.putExtra(ReminderActionReceiver.EXTRA_WEEK_KEY, weekKey);
            snoozeIntent.putExtra(ReminderActionReceiver.EXTRA_FOCUS, focus);
            snoozeIntent.putExtra(ReminderActionReceiver.EXTRA_TITLE, title);
            PendingIntent snoozePi = PendingIntent.getBroadcast(context, id * 10 + 2, snoozeIntent, piFlags);
            builder.addAction(0, "Snooze", snoozePi);
        }

        try {
            nm.notify(id, builder.build());
        } catch (SecurityException se) {
            Log.w(TAG, "Missing notification permission when posting", se);
        }
    }

    private static boolean armAlarm(Context context, JSONObject item, boolean tryExact) {
        AlarmManager am = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return false;

        int id = item.optInt("id", -1);
        long triggerAt = item.optLong("triggerAtMillis", 0L);
        if (id <= 0 || triggerAt <= System.currentTimeMillis()) return false;

        Intent intent = new Intent(context, ReminderPublisherReceiver.class);
        intent.putExtra(ReminderPublisherReceiver.EXTRA_REMINDER_JSON, item.toString());

        int flags = PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE;
        PendingIntent pi = PendingIntent.getBroadcast(context, id, intent, flags);

        if (tryExact && ReminderStore.canScheduleExactAlarms(context)) {
            try {
                am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAt, pi);
                return true;
            } catch (SecurityException se) {
                Log.w(TAG, "Exact alarm denied at schedule time, falling back to inexact", se);
            }
        }

        am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAt, pi);
        return false;
    }

    private static void cancelAlarmById(Context context, int id) {
        Intent intent = new Intent(context, ReminderPublisherReceiver.class);
        int flags = PendingIntent.FLAG_NO_CREATE | PendingIntent.FLAG_IMMUTABLE;
        PendingIntent pi = PendingIntent.getBroadcast(context, id, intent, flags);
        if (pi != null) {
            AlarmManager am = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
            if (am != null) {
                am.cancel(pi);
            }
            pi.cancel();
        }
    }

    private static JSONObject copyJson(JSONObject src) {
        try {
            return new JSONObject(src.toString());
        } catch (JSONException e) {
            return new JSONObject();
        }
    }
}
