package com.zipporefilltracker.app;

import android.app.AlarmManager;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.content.Context;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.os.Build;
import java.util.HashSet;
import java.util.Iterator;
import java.util.Set;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

public final class ReminderStore {
    public static final String PREFS_NAME = "ZIPPO_REMINDERS_STORE";
    public static final String SERVICE_CHANNEL_ID = "zippo-service";
    private static final String KEY_SCHEDULED_ITEMS = "scheduled_items";
    private static final String KEY_DONE_WEEKS = "done_weeks";
    private static final String KEY_PENDING_ACTIONS = "pending_actions";
    private static final String KEY_LAST_ALLOW_EXACT = "last_allow_exact";
    private static final String KEY_PENDING_OPEN_VIEW = "pending_open_view";

    private ReminderStore() {}

    public static SharedPreferences getPrefs(Context context) {
        return context.getApplicationContext().getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
    }

    public static void ensureNotificationChannel(Context context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        NotificationManager nm = context.getSystemService(NotificationManager.class);
        if (nm == null) return;
        if (nm.getNotificationChannel(SERVICE_CHANNEL_ID) != null) return;

        NotificationChannel channel = new NotificationChannel(
            SERVICE_CHANNEL_ID,
            "Zippo service reminders",
            NotificationManager.IMPORTANCE_HIGH
        );
        channel.setDescription("Weekly reminders for Zippo lighter maintenance, wick trimming, and flint checks");
        channel.enableVibration(true);
        channel.enableLights(true);
        channel.setLightColor(Color.parseColor("#f59e0b"));
        nm.createNotificationChannel(channel);
    }

    public static boolean canScheduleExactAlarms(Context context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) return true;
        AlarmManager am = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        return am == null || am.canScheduleExactAlarms();
    }

    public static JSONArray getScheduledItems(Context context) {
        String raw = getPrefs(context).getString(KEY_SCHEDULED_ITEMS, "[]");
        try {
            return new JSONArray(raw);
        } catch (JSONException e) {
            return new JSONArray();
        }
    }

    public static void saveScheduledItems(Context context, JSONArray items) {
        getPrefs(context).edit().putString(KEY_SCHEDULED_ITEMS, items.toString()).commit();
    }

    public static boolean getLastAllowExact(Context context) {
        return getPrefs(context).getBoolean(KEY_LAST_ALLOW_EXACT, true);
    }

    public static void setLastAllowExact(Context context, boolean allowExact) {
        getPrefs(context).edit().putBoolean(KEY_LAST_ALLOW_EXACT, allowExact).commit();
    }

    public static Set<String> getDoneWeeks(Context context) {
        Set<String> stored = getPrefs(context).getStringSet(KEY_DONE_WEEKS, null);
        return stored != null ? new HashSet<>(stored) : new HashSet<>();
    }

    public static boolean isWeekDone(Context context, String weekKey) {
        if (weekKey == null || weekKey.isEmpty()) return false;
        return getDoneWeeks(context).contains(weekKey);
    }

    public static void markWeekDone(Context context, String weekKey) {
        if (weekKey == null || weekKey.isEmpty()) return;
        Set<String> set = getDoneWeeks(context);
        set.add(weekKey);
        // Keep bounded to the most recent ~16 entries
        while (set.size() > 16) {
            Iterator<String> it = set.iterator();
            if (it.hasNext()) {
                String candidate = it.next();
                if (!candidate.equals(weekKey)) {
                    it.remove();
                } else if (it.hasNext()) {
                    it.next();
                    it.remove();
                } else {
                    break;
                }
            }
        }
        getPrefs(context).edit().putStringSet(KEY_DONE_WEEKS, set).commit();
    }

    public static void unmarkWeekDone(Context context, String weekKey) {
        if (weekKey == null || weekKey.isEmpty()) return;
        Set<String> set = getDoneWeeks(context);
        if (set.remove(weekKey)) {
            getPrefs(context).edit().putStringSet(KEY_DONE_WEEKS, set).commit();
        }
    }

    public static JSONArray getPendingActions(Context context) {
        String raw = getPrefs(context).getString(KEY_PENDING_ACTIONS, "[]");
        try {
            return new JSONArray(raw);
        } catch (JSONException e) {
            return new JSONArray();
        }
    }

    public static synchronized void enqueuePendingAction(Context context, JSONObject action) {
        JSONArray queue = getPendingActions(context);
        queue.put(action);
        getPrefs(context).edit().putString(KEY_PENDING_ACTIONS, queue.toString()).commit();
    }

    public static synchronized JSONArray drainPendingActions(Context context) {
        JSONArray queue = getPendingActions(context);
        getPrefs(context).edit().putString(KEY_PENDING_ACTIONS, "[]").commit();
        return queue;
    }

    public static void setPendingOpenView(Context context, String view) {
        if (view == null || view.isEmpty()) {
            getPrefs(context).edit().remove(KEY_PENDING_OPEN_VIEW).commit();
        } else {
            getPrefs(context).edit().putString(KEY_PENDING_OPEN_VIEW, view).commit();
        }
    }

    public static String consumePendingOpenView(Context context) {
        String view = getPrefs(context).getString(KEY_PENDING_OPEN_VIEW, null);
        if (view != null) {
            getPrefs(context).edit().remove(KEY_PENDING_OPEN_VIEW).commit();
        }
        return view;
    }
}
