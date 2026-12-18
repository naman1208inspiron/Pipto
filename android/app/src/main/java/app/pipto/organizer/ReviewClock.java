
package app.pipto.organizer;

import java.util.Calendar;
import java.util.Locale;

final class ReviewClock {
    private ReviewClock() {}
    static String date(Calendar c) {
        return String.format(Locale.US,"%04d-%02d-%02d",c.get(Calendar.YEAR),c.get(Calendar.MONTH)+1,c.get(Calendar.DAY_OF_MONTH));
    }

    static String monday(Calendar c) {
        Calendar start=(Calendar)c.clone();
        start.add(Calendar.DATE,-((c.get(Calendar.DAY_OF_WEEK)+5)%7));
        return date(start);
    }

    static Calendar next(Calendar now,int minutes) {
        Calendar at=(Calendar)now.clone();
        at.set(Calendar.HOUR_OF_DAY,minutes/60);
        at.set(Calendar.MINUTE,minutes%60);
        at.set(Calendar.SECOND,0);
        at.set(Calendar.MILLISECOND,0);
        if(!at.after(now))at.add(Calendar.DATE,1);
        return at;
    }

    static boolean mayPost(Calendar now, int minutes, String lastDay) {
        int delay=now.get(Calendar.HOUR_OF_DAY)*60+now.get(Calendar.MINUTE)-minutes;
        return delay>=0 && delay<120 && !date(now).equals(lastDay);
    }

    static boolean includeRoad(String day,String start) {
        return !start.isEmpty() && start.compareTo(day)<=0;
    }

    static boolean includeWeek(Calendar now, boolean daily, String start, String end, boolean complete) {
        if(complete || (!daily && now.get(Calendar.DAY_OF_WEEK)!=Calendar.SUNDAY))return false;
        String week=monday(now);
        return start.compareTo(week)<=0 && (end.isEmpty()||end.compareTo(week)>=0);
    }
}