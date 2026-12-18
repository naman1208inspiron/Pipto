
package app.pipto.organizer;

import android.app.*;
import android.content.*;
import android.database.Cursor;
import android.database.sqlite.SQLiteDatabase;
import android.os.Build;
import android.util.Log;
import androidx.core.app.NotificationCompat;
import java.nio.charset.StandardCharsets;
import java.util.Calendar;
import java.util.Locale;
import javax.crypto.Cipher;
import javax.crypto.spec.GCMParameterSpec;
import org.json.*;

public final class ReviewReceiver extends BroadcastReceiver {
    static final String OPEN="app.pipto.organizer.REVIEW";
    private static final String FIRE="app.pipto.organizer.EVENING";
    private static final String CHANNEL="pipto_evening";
    private static final int ID=-2719;

    // Read just the encrypted metadata row, never task titles or card records.
    private static JSONObject plan(Context c) throws Exception {
        if(!c.getDatabasePath("pipto.db").exists())return null;
        try(SQLiteDatabase db=c.openOrCreateDatabase("pipto.db",0,null);
            Cursor row=db.rawQuery("SELECT iv,body FROM records WHERE id='meta'",null)){
            if(!row.moveToFirst())return null;
            Cipher cipher=Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.DECRYPT_MODE,PiptoStore.key(),new GCMParameterSpec(128,row.getBlob(0)));
            cipher.updateAAD("meta".getBytes(StandardCharsets.UTF_8));
            return new JSONObject(new String(cipher.doFinal(row.getBlob(1)),StandardCharsets.UTF_8)).optJSONObject("reviewPlan");
        }
    }

    static synchronized void refresh(Context c,JSONObject p,boolean fire){
        AlarmManager alarms=c.getSystemService(AlarmManager.class);
        NotificationManager manager=c.getSystemService(NotificationManager.class);
        PendingIntent alarm=PendingIntent.getBroadcast(c,ID,new Intent(c,ReviewReceiver.class).setAction(FIRE),
            PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
        if(p==null || !p.optBoolean("enabled")){
            alarms.cancel(alarm); manager.cancel(ID);
            c.getSharedPreferences("evening",Context.MODE_PRIVATE).edit().remove("expected").apply();
            return;
        }
        if(Build.VERSION.SDK_INT>=26){
            manager.createNotificationChannel(new NotificationChannel(CHANNEL,"Evening review",NotificationManager.IMPORTANCE_DEFAULT));
        }
        Calendar now=Calendar.getInstance(Locale.US);
        int minutes=p.optInt("minutes",1200);
        if(minutes<0||minutes>1439)minutes=1200;
        SharedPreferences prefs=c.getSharedPreferences("evening",Context.MODE_PRIVATE);
        // A save can race a delayed alarm. Don't replace a due check-in with tomorrow's.
        long expected=prefs.getLong("expected",0);
        boolean pending=expected>0 && expected<=now.getTimeInMillis() &&
            now.getTimeInMillis()-expected<7200000L && prefs.getInt("minutes",-1)==minutes;
        long next=ReviewClock.next(now,minutes).getTimeInMillis();
        alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP,next,alarm);
        prefs.edit().putLong("expected",next).putInt("minutes",minutes).apply();
        String day=ReviewClock.date(now),week=ReviewClock.monday(now);
        int tasks=0,targets=0;
        JSONArray due=p.optJSONArray("due"),ranges=p.optJSONArray("ranges");
        if(due!=null)for(int i=0;i<due.length();i++){
            if(due.optString(i).compareTo(day)<=0)tasks++;
        }
        if(ranges!=null)for(int i=0;i<ranges.length();i++){
            JSONObject g=ranges.optJSONObject(i);
            if(g==null)continue;
            JSONObject met=g.optJSONObject("met");
            if(ReviewClock.includeWeek(now,p.optBoolean("daily"),g.optString("start"),g.optString("end"),met!=null&&met.optBoolean(week)))targets++;
        }
        int milestones=0;
        String roadId="";
        JSONArray roads=p.optJSONArray("roads");
        if(roads!=null)for(int i=0;i<roads.length();i++){
            JSONObject road=roads.optJSONObject(i);
            if(road!=null&&ReviewClock.includeRoad(day,road.optString("start"))){
                if(milestones==0)roadId=road.optString("id");
                milestones++;
            }
        }
        if(tasks+targets+milestones==0){manager.cancel(ID);return;}
        boolean active=false;
        if(day.equals(prefs.getString("last",""))){
            for(android.service.notification.StatusBarNotification n:manager.getActiveNotifications())
                if(n.getId()==ID){active=true;break;}
        }
        if(!active && (!(fire||pending)||!ReviewClock.mayPost(now,minutes,prefs.getString("last",""))))return;
        if(!manager.areNotificationsEnabled())return;
        if(Build.VERSION.SDK_INT>=26&&manager.getNotificationChannel(CHANNEL).getImportance()==NotificationManager.IMPORTANCE_NONE)return;
        java.util.ArrayList<String> counts=new java.util.ArrayList<>();
        if(tasks>0)counts.add(tasks+(tasks==1?" task":" tasks"));
        if(targets>0)counts.add(targets+(targets==1?" weekly target":" weekly targets"));
        if(milestones>0)counts.add(milestones+(milestones==1?" active milestone":" active milestones"));
        String body=android.text.TextUtils.join(" · ",counts);
        Intent intent=new Intent(c,MainActivity.class).setAction(OPEN)
            .putExtra("weekly",targets>0).putExtra("tasks",tasks>0).putExtra("road",roadId)
            .addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP|Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent tap=PendingIntent.getActivity(c,ID,intent,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
        Notification notification=new NotificationCompat.Builder(c,CHANNEL)
            .setSmallIcon(R.drawable.ic_review).setContentTitle("Evening check-in")
            .setContentText(body).setContentIntent(tap).setAutoCancel(true)
            .setOnlyAlertOnce(true).setVisibility(NotificationCompat.VISIBILITY_PRIVATE).setTimeoutAfter(7200000L)
            .setCategory(NotificationCompat.CATEGORY_REMINDER).build();
        manager.notify(ID,notification);
        prefs.edit().putString("last",day).apply();
    }

    @Override public void onReceive(Context context,Intent intent){
        PendingResult result=goAsync();
        Context c=context.getApplicationContext();
        new Thread(()->{
            try{
                synchronized(ReviewReceiver.class){ refresh(c,plan(c),FIRE.equals(intent.getAction())); }
            }catch(Exception ex){Log.w("Pipto","Evening review unavailable",ex);}
            finally{result.finish();}
        },"PiptoReview").start();
    }
}