package app.pipto.organizer;

import android.content.Intent;
import android.database.Cursor;
import android.database.sqlite.SQLiteDatabase;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import androidx.biometric.BiometricPrompt;
import androidx.biometric.BiometricManager;
import androidx.core.content.ContextCompat;
import com.getcapacitor.*;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.security.KeyStore;
import java.nio.charset.StandardCharsets;
import javax.crypto.*;
import javax.crypto.spec.GCMParameterSpec;
import org.json.JSONArray;
import org.json.JSONObject;

@CapacitorPlugin(name="PiptoStore")
public class PiptoStore extends Plugin {
    // Capacitor forwards both the initial launch and subsequent singleTask intents.
    @Override protected void handleOnNewIntent(Intent intent) {
        if(ReviewReceiver.OPEN.equals(intent.getAction())){
            JSObject data=new JSObject();
            data.put("weekly",intent.getBooleanExtra("weekly",false));
            data.put("tasks",intent.getBooleanExtra("tasks",false));
            data.put("road",intent.getStringExtra("road"));
            intent.setAction(Intent.ACTION_MAIN);
            notifyListeners("eveningTap",data,true);
            return;
        }
        if (!Intent.ACTION_SEND.equals(intent.getAction()) || !"text/plain".equals(intent.getType())) return;
        CharSequence text = intent.getCharSequenceExtra(Intent.EXTRA_TEXT);
        if (text == null || text.length()==0 || text.length()>64000) return;
        JSObject payload = new JSObject();
        payload.put("text", text.toString());
        notifyListeners("incoming", payload, true);
        intent.removeExtra(Intent.EXTRA_TEXT);
    }
    private static final String ALIAS = "pipto-v1";
    private volatile boolean unlocked;
    private boolean locked() {
        return getContext().getSharedPreferences(ALIAS,0).getBoolean("lock",false);
    }
    private long stopped;
    @Override protected void handleOnStop() { stopped=android.os.SystemClock.elapsedRealtime(); }
    @Override protected void handleOnStart() {
        if (stopped>0 && android.os.SystemClock.elapsedRealtime()-stopped>=60000) unlocked=false;
        stopped=0;
    }
    @PluginMethod public void lock(PluginCall call) { unlocked=false; call.resolve(); }

    @PluginMethod public void authenticate(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            BiometricPrompt prompt = new BiometricPrompt(getActivity(),
                ContextCompat.getMainExecutor(getContext()), new BiometricPrompt.AuthenticationCallback(){
                @Override public void onAuthenticationError(int code, CharSequence message) {
                    call.reject(message.toString());
                }
                @Override public void onAuthenticationSucceeded(BiometricPrompt.AuthenticationResult result) {
                    unlocked=true;
                    if (call.hasOption("enable")) {
                        getContext().getSharedPreferences(ALIAS,0).edit()
                            .putBoolean("lock",call.getBoolean("enable",false)).apply();
                    }
                    call.resolve();
                }
            });
            prompt.authenticate(new BiometricPrompt.PromptInfo.Builder().setTitle("Unlock Pipto")
                .setAllowedAuthenticators(BiometricManager.Authenticators.BIOMETRIC_WEAK |
                    BiometricManager.Authenticators.DEVICE_CREDENTIAL).build());
        });
    }

    @PluginMethod public void confirmTick(PluginCall call){
        getActivity().runOnUiThread(()->{
            int effect=android.os.Build.VERSION.SDK_INT>=30?
                android.view.HapticFeedbackConstants.CONFIRM:android.view.HapticFeedbackConstants.VIRTUAL_KEY;
            getBridge().getWebView().performHapticFeedback(effect);
            call.resolve();
        });
    }
    static SecretKey key() throws Exception {
        KeyStore store=KeyStore.getInstance("AndroidKeyStore");
        store.load(null);
        if(store.containsAlias(ALIAS)) return (SecretKey)store.getKey(ALIAS,null);
        KeyGenerator generator=KeyGenerator.getInstance("AES","AndroidKeyStore");
        generator.init(new KeyGenParameterSpec.Builder(ALIAS,KeyProperties.PURPOSE_ENCRYPT |
            KeyProperties.PURPOSE_DECRYPT).setBlockModes("GCM").setEncryptionPaddings("NoPadding").build());
        return generator.generateKey();
    }

    private SQLiteDatabase database() {
        SQLiteDatabase db=getContext().openOrCreateDatabase("pipto.db",0,null);
        db.execSQL("CREATE TABLE IF NOT EXISTS records (id TEXT PRIMARY KEY, iv BLOB, body BLOB)");
        return db;
    }

    @PluginMethod public synchronized void read(PluginCall call) {
        JSObject out=new JSObject();
        out.put("protected",locked());
        if(locked() && !unlocked){ out.put("locked",true); call.resolve(out); return; }
        try(SQLiteDatabase db=database(); Cursor rows=db.rawQuery("SELECT id,iv,body FROM records ORDER BY rowid",null)){
            SecretKey secret=key();
            JSONArray data=new JSONArray();
            while(rows.moveToNext()){
                Cipher c=Cipher.getInstance("AES/GCM/NoPadding");
                c.init(Cipher.DECRYPT_MODE,secret,new GCMParameterSpec(128,rows.getBlob(1)));
                c.updateAAD(rows.getString(0).getBytes(StandardCharsets.UTF_8));
                data.put(new JSONObject(new String(c.doFinal(rows.getBlob(2)),StandardCharsets.UTF_8)));
            }
            out.put("rows",data);
            call.resolve(out);
        } catch(Exception e){ call.reject("Unable to open the encrypted database.",e); }
    }

    @PluginMethod public synchronized void save(PluginCall call) {
        if(locked() && !unlocked){call.reject("Unlock Pipto first.");return;}
        try(SQLiteDatabase db=database()){
            SecretKey secret=key();
            JSArray rows=call.getArray("rows");
            db.beginTransaction();
            try {
                db.delete("records",null,null);
                for(int i=0;i<rows.length();i++){
                    JSONObject row=rows.getJSONObject(i);
                    String id=row.getString("id");
                    Cipher c=Cipher.getInstance("AES/GCM/NoPadding");
                    c.init(Cipher.ENCRYPT_MODE,secret);
                    c.updateAAD(id.getBytes(StandardCharsets.UTF_8));
                    db.execSQL("INSERT INTO records VALUES (?,?,?)",new Object[]{id,c.getIV(),
                        c.doFinal(row.toString().getBytes(StandardCharsets.UTF_8))});
                }
                db.setTransactionSuccessful();
            } finally { db.endTransaction(); }
            JSObject result=new JSObject();
            try {
                ReviewReceiver.refresh(getContext(),rows.getJSONObject(0).optJSONObject("reviewPlan"),false);
                result.put("reviewReady",true);
            } catch(Exception e){result.put("reviewReady",false);}
            call.resolve(result);
        } catch(Exception e){call.reject("Could not save changes.",e);}
    }
}

