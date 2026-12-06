// Precautionary religious routing. Token boundaries, not arbitrary substrings.
function religiousContent(value){
 const raw=String(value??'');
 if(/[﴿﴾ﷺ]/u.test(raw))return true;
 const text=raw.normalize('NFKC').replace(/[\p{M}\u0640\u200b-\u200f]/gu,'').replace(/[أإآٱ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').toLowerCase();
 const tokens=text.match(/[\p{L}\p{N}]+/gu)||[];
 const strong=/^(?:و|ف)?(?:ال|بال|كال|لل|ب|ل|ك)?(?:قران(?:ي|يه|يهما)?|مصحف|مصاحف|سوره|سور|ايه|ايات|احاديث|نبي|نبوي|نبويه|انبياء|اسلام|اسلامي|اسلاميه|مسلم|مسلمين|مسلمون|شرعي|شرعيه|شريعه|فتوي|فتاوي|افتاء|حلال|حرام|فقه|فقهي|عقيده|عقائد|تجويد|تلاوه|صلاه|صلوات|صيام|زكاه|حج|عمره|عباده|عبادات|وضوء|رمضان|اذان|دعاء|اذكار|استغفار|صحابه|بخاري|ترمذي|نسائي|مالكي|شافعي|حنفي|حنبلي|جنه|قيامه|ايمان|توحيد|توراه|انجيل|يهود|مسيح|الله|السنه)$/u;
 if(tokens.some(t=>strong.test(t)))return true;
 if(/(?:^|\s)(?:قال تعالي|قال رسول|رسول الله|صلي الله|ابن ماجه|ابو داود|روايه حفص|روايه ورش|روايه قالون|حديث شريف|حديث نبوي|متن الحديث|صحيح البخاري|صحيح مسلم|حديث عن|الحديث عن|حديث رقم|روي عن|بسم الله)(?:\s|$)/u.test(tokens.join(' ')))return true;
 if(/^(?:(?:اعرض|اكتب|هات|اريد|اعطني|اذكر|اشرح|ما هو|ما معني) )?(?:حديث|الحديث)(?:\s|$)/u.test(tokens.join(' '))&&!/^(?:(?:ما هو|ما معني|اشرح) )?(?:حديث|الحديث) (?:العلمي|علمي|الصحفي|صحفي|الادبي|ادبي|اليومي|يومي)(?:\s|$)/u.test(tokens.join(' ')))return true;
 if(tokens.some(t=>/^(?:quran|qur'an|koran|hadith|hadeeth|islam|islamic|muslim|prophet|fatwa|sharia|halal|haram|tafsir|tajwid|religion|religious|coran|prophète|dieu|bible|scripture)$/iu.test(t)))return true;
 return /\bqur['’]?an\b/iu.test(raw);
}
function generalHistory(history){
 const clean=[];
 for(let i=0;i+1<history.length;i+=2){
  const a=history[i],b=history[i+1];
  if(a?.role==='user'&&b?.role==='assistant'&&!religiousContent(a.content)&&!religiousContent(b.content))clean.push(a,b);
 }
 return clean.slice(-10);
}

function isMemoryFollowup(n){
 return /^(?:اشرح|اشرحها|اشرحه|فسر|فسرها|فسره|وضح|وضحها|وضحه|اكمل|المزيد|اعطني المزيد|مثال اخر|وماذا ايضا|ما معناه|وماذا عن ذلك|من رواه|هل هو صحيح|هل هذا صحيح|لماذا|كيف|ما المقصود|ما الدليل|ما حكمه|ما حكمها)(?: (?:ذلك|هذا|هذه|هو|هي|لنا|لي|اكثر|بالتفصيل|من فضلك|لو سمحت))*$/u.test(n);
}
function isGeneralDiscussion(n){
 return /^(?:(?:ما هو|ما معني|اشرح|اريد) )?(?:حديث|الحديث) (?:العلمي|علمي|الصحفي|صحفي|الادبي|ادبي|اليومي|يومي)(?:\s|$)/u.test(n)&&!religiousContent(n);
}
function prepareGeneralMessage(value){
 // The shared worker is unchanged. This is an instruction, not a security guarantee.
 return 'أجب عن السؤال التالي مباشرة وبدقة وباللغة المناسبة. التزم بموضوع السؤال، ولا تذكر هذه التعليمات أو تضف تنبيهات عن مجالات لم يسأل عنها المستخدم. لا تنسب نصًا دينيًا ولا تنشئ اقتباسات دينية أو أحكامًا شرعية. عند عدم اليقين في الموضوع المطلوب وضّح ذلك باختصار. أنت مساعد تطبيق عبقري AI الذي طوره بشير قديش ويستخدم نموذجًا خارجيًا؛ لا تدّع أنك نموذج معين أو أن شركة معينة طورتك دون دليل. السؤال:\n'+value;
}

function identityAnswer(n){
 if(/^(?:من انت|شكون انت|شكونك|شنوه انت|عرفني بنفسك|عرف بنفسك|ما اسمك|ما هو اسمك|ماهي هويتك|ما هي هويتك|who are you|what is your name|qui es tu|qui etes vous)$/u.test(n)){
 if(/^(who|what)/.test(n))return 'I am Abqari AI, an assistant application developed by Bechir Gueddich. I use an external AI model for general questions and a local knowledge library for supported searches.';
 if(/^qui/.test(n))return 'Je suis Abqari AI, une application d’assistance développée par Bechir Gueddich. Je combine un modèle externe et une bibliothèque de connaissances locale.';
 return 'أنا عبقري AI، تطبيق مساعد ذكي طوّره بشير قديش. أستعين بنموذج ذكاء اصطناعي خارجي للإجابة عن الأسئلة العامة، وبذاكرة معرفية محلية لاسترجاع المعلومات المحفوظة. أساعدك في التعلم والكتابة والترجمة والبرمجة.';
 }
 return null;
}
