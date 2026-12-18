package com.abqari.ai.review;
import android.app.Activity;
import android.os.Bundle;
import android.webkit.*;
import android.net.Uri;
import android.content.Intent;
import android.Manifest;
import android.content.pm.PackageManager;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import org.json.JSONObject;
import java.util.ArrayList;
import android.graphics.Color;
import android.widget.Toast;
import java.io.*;
public class MainActivity extends Activity {
 private static final String HOME="https://appassets.androidplatform.net/assets/abqari-7-1-display-review.html";
 private WebView web;
 private Am6Engine am6;
 private LocalBackupBridge backup;
 private AttachmentBridge attachments;
 private SpeechRecognizer recognizer;
 private int micToken=0;
 private int pendingPermission=0;
 private static final int MIC_PERMISSION=84;
 private void micEvent(int token,String state,String detail){
  if(web!=null)web.evaluateJavascript("window.abqMicEvent&&window.abqMicEvent("+token+","+JSONObject.quote(state)+","+JSONObject.quote(detail)+")",null);
 }
 private void endMic(boolean cancel){
  int token=micToken;micToken=0;
  SpeechRecognizer old=recognizer;recognizer=null;
  if(old!=null){if(cancel)old.cancel();old.destroy();}
  if(token!=0)micEvent(token,"end","");
 }
 private void micFailure(int token,String reason){micEvent(token,"error",reason);if(micToken==token)endMic(true);}
 private void startMic(int token){
  endMic(true);micToken=token;
  if(checkSelfPermission(Manifest.permission.RECORD_AUDIO)!=PackageManager.PERMISSION_GRANTED){
   pendingPermission=token;requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO},MIC_PERMISSION);return;
  }
  listenMic(token);
 }
 private void listenMic(int token){
  if(micToken!=token)return;
  if(!SpeechRecognizer.isRecognitionAvailable(this)){micFailure(token,"خدمة التعرف على الكلام غير متوفرة في الهاتف.");return;}
  try{
   SpeechRecognizer sr=SpeechRecognizer.createSpeechRecognizer(this);recognizer=sr;
   sr.setRecognitionListener(new RecognitionListener(){
    private boolean active(){return recognizer==sr&&micToken==token;}
    public void onReadyForSpeech(Bundle b){if(active())micEvent(token,"start","");}
    public void onBeginningOfSpeech(){}
    public void onRmsChanged(float rms){}
    public void onBufferReceived(byte[] data){}
    public void onEndOfSpeech(){}
    public void onError(int error){if(active())micFailure(token,error==SpeechRecognizer.ERROR_NO_MATCH||error==SpeechRecognizer.ERROR_SPEECH_TIMEOUT?"لم أسمع كلامًا واضحًا، حاول مرة أخرى.":error==SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS?"يرجى السماح للميكروفون.":"تعذر التعرف على الكلام ("+error+").");}
    public void onResults(Bundle b){
     if(!active())return;
     ArrayList<String> words=b.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
     if(words!=null&&!words.isEmpty())micEvent(token,"result",words.get(0));
     else micEvent(token,"error","لم يتم التعرف على الكلام.");
     endMic(false);
    }
    public void onPartialResults(Bundle b){}
    public void onEvent(int type,Bundle b){}
   });
   Intent intent=new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
   intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL,RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
   intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE,"ar-TN");
   intent.putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS,false);
   intent.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS,1);
   sr.startListening(intent);
  }catch(Exception e){micFailure(token,"تعذر تشغيل الميكروفون.");}
 }
 @Override public void onRequestPermissionsResult(int requestCode,String[] permissions,int[] grants){
  super.onRequestPermissionsResult(requestCode,permissions,grants);
  if(requestCode!=MIC_PERMISSION)return;
  int token=pendingPermission;pendingPermission=0;
  if(token==0||token!=micToken)return;
  if(grants.length>0&&grants[0]==PackageManager.PERMISSION_GRANTED)listenMic(token);
  else micFailure(token,"يرجى السماح بإذن الميكروفون من إعدادات التطبيق.");
 }
 private void stopMic(int token){
  if(token!=micToken)return;
  if(recognizer!=null){try{recognizer.stopListening();}catch(Exception e){endMic(true);}}
  else{pendingPermission=0;endMic(true);}
 }
 private final class VoiceBridge {
  @JavascriptInterface public void speak(String text,int token){runOnUiThread(()->{if(am6!=null)am6.speak(text,token);});}
  @JavascriptInterface public void stop(){runOnUiThread(()->{if(am6!=null)am6.stop();});}
  @JavascriptInterface public void startMic(int token){runOnUiThread(()->MainActivity.this.startMic(token));}
  @JavascriptInterface public void stopMic(int token){runOnUiThread(()->MainActivity.this.stopMic(token));}
 }
 @Override public void onCreate(Bundle b){
  super.onCreate(b);
  getWindow().setStatusBarColor(Color.rgb(8,13,32));
  getWindow().setNavigationBarColor(Color.rgb(8,13,32));
  web=new WebView(this);
  web.setBackgroundColor(Color.rgb(8,13,32));
  WebSettings s=web.getSettings();
  s.setJavaScriptEnabled(true); s.setDomStorageEnabled(true);
  s.setAllowFileAccess(false); s.setAllowContentAccess(false);
  s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
  s.setSupportMultipleWindows(false);
  CookieManager.getInstance().setAcceptThirdPartyCookies(web,false);
  web.setWebViewClient(new WebViewClient(){
   @Override public WebResourceResponse shouldInterceptRequest(WebView view,WebResourceRequest request){
    Uri u=request.getUrl();
    if("appassets.androidplatform.net".equals(u.getHost())){
     if("https".equals(u.getScheme())&&"/assets/abqari-7-1-display-review.html".equals(u.getPath())){
      try{return new WebResourceResponse("text/html","UTF-8",getAssets().open("index.html"));}
      catch(IOException e){return new WebResourceResponse("text/plain","UTF-8",new ByteArrayInputStream("Asset unavailable".getBytes()));}
     }
     return new WebResourceResponse("text/plain","UTF-8",404,"Not Found",null,new ByteArrayInputStream(new byte[0]));
    }
    // Only the configured experimental brain may receive network requests.
    if("https".equals(u.getScheme())&&"abqari-multi-80-test.gueddich46.workers.dev".equals(u.getHost())&&!request.isForMainFrame()&&java.util.Arrays.asList("/public/brain","/public/brain-explain","/public/memory-rag","/public/attachment").contains(u.getPath()))return null;
    return new WebResourceResponse("text/plain","UTF-8",403,"Blocked",null,new ByteArrayInputStream(new byte[0]));
   }
   @Override public boolean shouldOverrideUrlLoading(WebView view,WebResourceRequest request){
    Uri u=request.getUrl();
    if(HOME.equals(u.toString()))return false;
    if(request.isForMainFrame()&&request.hasGesture()&&"https".equals(u.getScheme())&&!"appassets.androidplatform.net".equals(u.getHost())){
     try{startActivity(new Intent(Intent.ACTION_VIEW,u));}catch(Exception e){Toast.makeText(MainActivity.this,"لا يوجد متصفح متاح",Toast.LENGTH_SHORT).show();}
    }
    return true;
   }
  });
  am6=new Am6Engine(this,(token,state,detail)->{if(web!=null)web.evaluateJavascript("window.abqAm6State&&window.abqAm6State("+token+","+org.json.JSONObject.quote(state)+","+org.json.JSONObject.quote(detail)+")",null);});
  web.addJavascriptInterface(new VoiceBridge(),"AbqariAM6");
  backup=new LocalBackupBridge(this,web,HOME);
  web.addJavascriptInterface(backup,"AbqariBackup");
  attachments=new AttachmentBridge(this,web,HOME);
  web.addJavascriptInterface(attachments,"AbqariAttachments");
  web.setWebChromeClient(new WebChromeClient());
  setContentView(web);web.loadUrl(HOME);
 }
 @Override protected void onActivityResult(int request,int result,Intent data){
  super.onActivityResult(request,result,data);if(attachments!=null&&attachments.onResult(request,result,data))return;if(backup!=null)backup.onResult(request,result,data);
 }
 @Override public void onBackPressed(){if(web!=null&&web.canGoBack())web.goBack();else super.onBackPressed();}
 @Override protected void onStop(){pendingPermission=0;endMic(true);if(am6!=null)am6.stop();if(web!=null)web.evaluateJavascript("typeof cancelSpeech==='function'&&cancelSpeech()",null);super.onStop();}
 @Override protected void onDestroy(){pendingPermission=0;endMic(true);if(am6!=null){am6.close();am6=null;}if(backup!=null){backup.close();backup=null;}if(attachments!=null){attachments.close();attachments=null;}if(web!=null){web.removeJavascriptInterface("AbqariAttachments");web.removeJavascriptInterface("AbqariBackup");web.removeJavascriptInterface("AbqariAM6");web.destroy();web=null;}super.onDestroy();}
}

