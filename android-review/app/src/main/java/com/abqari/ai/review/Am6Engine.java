package com.abqari.ai.review;
import android.content.Context;
import android.os.Handler;
import android.os.Looper;
import android.media.MediaPlayer;
import ai.onnxruntime.*;
import com.chaquo.python.Python;
import com.chaquo.python.PyObject;
import com.chaquo.python.android.AndroidPlatform;
import org.json.*;
import java.io.*;
import java.util.*;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicInteger;
// The tested AM6 0.2 model, CATT decoder and phoneme preparation remain unchanged.
public final class Am6Engine {
 interface Listener { void state(int token,String state,String detail); }
 private final Context context;
 private final Listener listener;
 private final Handler main=new Handler(Looper.getMainLooper());
 private final ExecutorService worker=Executors.newSingleThreadExecutor();
 private final AtomicInteger generation=new AtomicInteger();
 private OrtEnvironment env;
 private OrtSession session,encoder,decoder;
 private PyObject frontend;
 private int maxTokens;
 private MediaPlayer player;
 private CountDownLatch playback;
 private volatile boolean closed;
 private static final int RATE=24000;
 Am6Engine(Context context,Listener listener){this.context=context.getApplicationContext();this.listener=listener;}
 private android.content.res.AssetManager getAssets(){return context.getAssets();}
 private byte[] asset(String name)throws IOException {
  try(InputStream in=getAssets().open(name); ByteArrayOutputStream out=new ByteArrayOutputStream()){
   byte[] b=new byte[65536];int n;while((n=in.read(b))!=-1)out.write(b,0,n);return out.toByteArray();
  }
 }

 private void init()throws Exception {
  if(frontend!=null)return;
  try{
   env=OrtEnvironment.getEnvironment();
   try(OrtSession.SessionOptions opts=new OrtSession.SessionOptions()){
    opts.setIntraOpNumThreads(2);
    session=env.createSession(asset("model.onnx"),opts);
    encoder=env.createSession(asset("catt-encoder.onnx"),opts);
    decoder=env.createSession(asset("catt-decoder.onnx"),opts);
   }
   maxTokens=new JSONObject(new String(asset("model.json"),java.nio.charset.StandardCharsets.UTF_8)).getInt("max_tokens")-12;
   if(!Python.isStarted())Python.start(new AndroidPlatform(context));
   frontend=Python.getInstance().getModule("mobile_frontend");
  }catch(Exception e){releaseSessions();throw e;}
 }
 private long[][] ids(JSONArray a)throws JSONException{long[][] x=new long[1][a.length()];for(int i=0;i<a.length();i++)x[0][i]=a.getLong(i);return x;}
 // Exact CATT encoder-decoder inference. Python handles the original text rules.
 private static Map<String,OnnxTensor> inputs(Object... pairs){Map<String,OnnxTensor> m=new HashMap<>();for(int i=0;i<pairs.length;i+=2)m.put((String)pairs[i],(OnnxTensor)pairs[i+1]);return m;}
 public String predict(String input)throws Exception{
  JSONArray srcJson=new JSONArray(input);
  int n=srcJson.length();if(n<2||n>256)throw new IOException("Invalid CATT input");
  long[][] src=ids(srcJson);
  boolean[][][][] sm=new boolean[1][1][n][n];
  for(int a=0;a<n;a++)for(int b=0;b<n;b++)sm[0][0][a][b]=src[0][a]!=0&&src[0][b]!=0;
  try(OnnxTensor st=OnnxTensor.createTensor(env,src);OnnxTensor mt=OnnxTensor.createTensor(env,sm);OrtSession.Result encoded=encoder.run(inputs("src",st,"src_mask",mt))){
   OnnxTensor enc=(OnnxTensor)encoded.get(0);
   long[] target=new long[n];target[0]=1;
   for(int len=1;len<n;len++){
    long[][] prefix=new long[][]{Arrays.copyOf(target,len)};
    boolean[][][][] tm=new boolean[1][1][len][len],cross=new boolean[1][1][len][n];
    for(int a=0;a<len;a++){for(int b=0;b<len;b++)tm[0][0][a][b]=prefix[0][a]!=0&&prefix[0][b]!=0&&b<=a;for(int b=0;b<n;b++)cross[0][0][a][b]=prefix[0][a]!=0&&src[0][b]!=0;}
    try(OnnxTensor tt=OnnxTensor.createTensor(env,prefix);OnnxTensor mask=OnnxTensor.createTensor(env,tm);OnnxTensor cm=OnnxTensor.createTensor(env,cross);OrtSession.Result out=decoder.run(inputs("trg",tt,"enc_src",enc,"trg_mask",mask,"src_trg_mask",cm))){
     float[][][] logits=(float[][][])out.get(0).getValue();
     float[] last=logits[0][len-1];int best=0;for(int k=1;k<last.length;k++)if(last[k]>last[best])best=k;
     target[len]=src[0][len]==3?3:best;
    }
   }
   JSONArray out=new JSONArray();for(long v:target)out.put(v);return out.toString();
  }
 }
 private float[] synth(JSONObject piece)throws Exception{
  Map<String,OnnxTensor> input=new HashMap<>();
  try{
   input.put("tokens",OnnxTensor.createTensor(env,ids(piece.getJSONArray("tokens"))));input.put("stress",OnnxTensor.createTensor(env,ids(piece.getJSONArray("stress"))));
   input.put("voice",OnnxTensor.createTensor(env,new long[]{1}));input.put("speed",OnnxTensor.createTensor(env,new float[]{1}));input.put("pitch_shift",OnnxTensor.createTensor(env,new float[]{0}));input.put("pitch_range",OnnxTensor.createTensor(env,new float[]{1}));
   try(OrtSession.Result result=session.run(input)){Object value=result.get(0).getValue();if(value instanceof float[])return (float[])value;if(value instanceof float[][])return ((float[][])value)[0];if(value instanceof float[][][])return ((float[][][])value)[0][0];throw new IOException("Unexpected audio shape");}
  }finally{for(OnnxTensor tensor:input.values())tensor.close();}
 }

 private boolean active(int id){return !closed&&id==generation.get();}
 private void state(int id,int token,String name,String detail){
  main.post(()->{if(active(id))listener.state(token,name,detail);});
 }
 private void releasePlayer(){
  if(player!=null){player.release();player=null;}
  if(playback!=null){playback.countDown();playback=null;}
 }
 void stop(){generation.incrementAndGet();main.post(this::releasePlayer);}
 void speak(String text,int token){
  if(closed)return;
  final int id=generation.incrementAndGet();
  main.post(this::releasePlayer);
  if(text==null||text.trim().isEmpty()||text.length()>12000){
   state(id,token,"error","النص فارغ أو يتجاوز 12000 حرف.");return;
  }
  state(id,token,"loading","");
  worker.execute(()->{
   try{
    if(!active(id))return;init();if(!active(id))return;
    // Match standalone AM6 0.2 exactly for its supported 600-character input.
    // For longer answers split only at original sentence/whitespace boundaries.
    List<String> batches=new ArrayList<>();
    String remaining=text.trim();
    while(remaining.length()>600){
     int cut=600;
     if(Character.isHighSurrogate(remaining.charAt(cut-1)))cut--;
     int boundary=-1;
     for(int i=cut-1;i>=Math.min(200,cut-1);i--){
      char c=remaining.charAt(i);
      if(c=='\n'||".!?؟،؛…".indexOf(c)>=0){boundary=i+1;break;}
     }
     if(boundary<0)for(int i=cut-1;i>=0;i--)if(Character.isWhitespace(remaining.charAt(i))){boundary=i+1;break;}
     if(boundary<1)boundary=cut;
     batches.add(remaining.substring(0,boundary));
     remaining=remaining.substring(boundary);
    }
    if(!remaining.trim().isEmpty())batches.add(remaining);
    boolean read=false;
    for(String batch:batches){
     if(!active(id))return;
     if(!batch.matches("(?s).*[\\u0621-\\u063a\\u0641-\\u064a\\p{Nd}].*"))continue;
     JSONArray pieces=new JSONArray(frontend.callAttr("prepare",batch,this,maxTokens).toString());
     List<float[]> chunks=new ArrayList<>();int samples=0;float peak=0;
     for(int i=0;i<pieces.length();i++){
      if(!active(id))return;
      float[] audio=synth(pieces.getJSONObject(i));
      for(float f:audio){if(!Float.isFinite(f))throw new IOException("Invalid samples");peak=Math.max(peak,Math.abs(f));}
      chunks.add(audio);samples+=audio.length;if(i+1<pieces.length())samples+=RATE*12/100;
     }
     if(peak<=0.001f||samples<=0)throw new IOException("Silent output");
     File file=File.createTempFile("am6-", ".wav",context.getCacheDir());
     try{
      try(DataOutputStream out=new DataOutputStream(new BufferedOutputStream(new FileOutputStream(file)))){
       out.writeBytes("RIFF");le32(out,36+samples*2);out.writeBytes("WAVEfmt ");le32(out,16);le16(out,1);le16(out,1);le32(out,RATE);le32(out,RATE*2);le16(out,2);le16(out,16);out.writeBytes("data");le32(out,samples*2);
       for(int i=0;i<chunks.size();i++){for(float x:chunks.get(i))le16(out,Math.round(x/peak*.9f*32767));if(i+1<chunks.size())for(int k=0;k<RATE*12/100;k++)le16(out,0);}
      }
      if(!active(id))return;
      play(file,id,token);read=true;
     }finally{file.delete();}
    }
    if(active(id))state(id,token,read?"done":"error",read?"":"المحرك مخصص للنصوص العربية.");
   }catch(Exception e){state(id,token,"error","تعذرت القراءة بمحرك AM6. جرّب نصًا عربيًا أقصر.");}
  });
 }
 private void play(File file,int id,int token)throws Exception{
  CountDownLatch done=new CountDownLatch(1);
  AtomicInteger failure=new AtomicInteger();
  main.post(()->{
   if(!active(id)){done.countDown();return;}
   releasePlayer();playback=done;
   try{
    MediaPlayer p=new MediaPlayer();player=p;
    p.setDataSource(file.getAbsolutePath());
    p.setOnPreparedListener(m->{if(!active(id)){releasePlayer();return;}m.start();listener.state(token,"playing","");});
    p.setOnCompletionListener(m->releasePlayer());
    p.setOnErrorListener((m,w,e)->{failure.set(1);releasePlayer();return true;});
    p.prepareAsync();
   }catch(Exception e){failure.set(1);releasePlayer();}
  });
  while(active(id)&&!done.await(150,TimeUnit.MILLISECONDS)){}
  if(failure.get()!=0)throw new IOException("Playback failed");
 }
 private static void le32(DataOutputStream o,int v)throws IOException{for(int i=0;i<4;i++)o.writeByte(v>>>(8*i));}
 private static void le16(DataOutputStream o,int v)throws IOException{o.writeByte(v);o.writeByte(v>>>8);}

 private void releaseSessions(){for(OrtSession s:new OrtSession[]{session,encoder,decoder})if(s!=null)try{s.close();}catch(Exception ignored){}session=encoder=decoder=null;frontend=null;}
 void close(){if(closed)return;closed=true;stop();worker.execute(this::releaseSessions);worker.shutdown();}
}
