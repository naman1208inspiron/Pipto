
package app.pipto.organizer;

import java.util.*;
public class ReviewClockTest {
    static Calendar time(int year,int month,int day,int hour,int minute){
        Calendar c=Calendar.getInstance(TimeZone.getTimeZone("Asia/Kolkata"),Locale.US);
        c.clear(); c.set(year,month-1,day,hour,minute); return c;
    }
    public static void main(String[] args){
        Calendar sun=time(2027,1,3,19,59);
        assert ReviewClock.monday(sun).equals("2026-12-28");
        Calendar at=ReviewClock.next(sun,1200);
        assert at.get(Calendar.HOUR_OF_DAY)==20;
        assert !ReviewClock.mayPost(sun,1200,"");
        assert ReviewClock.mayPost(at,1200,"");
        assert !ReviewClock.mayPost(at,1200,"2027-01-03");
        assert !ReviewClock.mayPost(time(2027,1,3,22,0),1200,"");
        Calendar mon=ReviewClock.next(at,1200);
        assert ReviewClock.date(mon).equals("2027-01-04");
        assert ReviewClock.includeWeek(at,false,"2026-12-28","2026-12-28",false);
        assert !ReviewClock.includeWeek(at,false,"2026-12-28","",true);
        assert !ReviewClock.includeWeek(mon,true,"2026-12-28","2026-12-28",false);
        assert !ReviewClock.includeWeek(mon,false,"2026-12-28","",false);
        assert ReviewClock.includeWeek(mon,true,"2027-01-04","",false);
        assert !ReviewClock.includeWeek(mon,true,"2027-01-11","",false);
        assert !ReviewClock.includeRoad("2027-01-01","2027-01-02");
        assert ReviewClock.includeRoad("2027-01-02","2027-01-02");
        assert ReviewClock.includeRoad("2027-01-03","2027-01-02");
        assert !ReviewClock.includeRoad("2027-01-01","");
        System.out.println("PASS roadmap activation and overdue checks");
        System.out.println("PASS native review timing, late alarms, suppression, Monday, Sunday and year boundary");
    }
}