# PERFUMIA — تحديث التسجيل الصوتي والـ QR

## الملفات
- `voice_capture.py`: الملف الكامل، تسجيل PCM خام إلى STOP ثم تحويله إلى WAV مكتمل ومعالج، وتشغيل PipeWire مع إظهار أخطاء التشغيل.
- `app.py`: الملف الكامل، حماية إنشاء الطلب أثناء التسجيل، إظهار أخطاء التشغيل، وإغلاق الصوت عند الخروج الطبيعي.
- `run.sh`: الملف الكامل، تفعيل pi_i2s افتراضياً وتحديد كرت Google voiceHAT واسم مخرج PipeWire اللذين ظهرا على جهازك. يمكن تجاوزهما بمتغيرات البيئة.
- `test_pi_record_start_stop.py`: اختبارات محدثة، منها اختبار SoX الحقيقي باستخدام إشارة صناعية.

لا يحتوي التحديث على .env أو مفاتيح أو ملفات Arduino أو تغييرات Backend. استخدمي الملفات مع باقي ملفات kiosk الموجودة. لا ترفعي firmware جديداً.

## السبب
الملف القديم عرض مدة 18 ساعة و38 دقيقة مع أن بياناته الفعلية 33.875 ثانية، وSoX أعطى Premature EOF. هذا دليل على عدم اتساق رأس WAV مع البيانات، وليس دليلاً على سبب توقف recorder وحده. التسجيل الخام يمنع الاعتماد على رأس WAV غير المكتمل. عند STOP يتم إنهاء arecord عبر SIGINT وانتظار خروجه، ثم إنشاء WAV مستقل والتحقق من عدد البايتات الفعلي. لا يتوفر ملف للرفع قبل نجاح هذه المعالجة.

## الإعدادات
INMP441: 48000 Hz، S32_LE، Stereo. القناة الأولى فقط لأن L/R موصول بالأرضي. High-pass 100 Hz، Low-pass 7500 Hz، تطبيع الذروة إلى -3 dB. الناتج: WAV mono، 48000 Hz، PCM signed 16-bit. التحسين يرفع التسجيل الضعيف وقد يرفع الضوضاء أيضاً؛ ليس إزالة ضوضاء كاملة. المعالجة تتم عند STOP؛ التسجيلات الطويلة قد تؤخر الواجهة أثناء المعالجة. لا يوجد مؤقت تسجيل مفروض، لكن التخزين وحد الرفع 10 MB يضعان حدوداً عملية. يستخدم عميل API الأصلي ffmpeg لضغط التسجيلات الأكبر إلى Ogg/Opus.

## التثبيت
احفظي ZIP على Windows Downloads وفكي الضغط إلى Perfumia_Audio_Update. من PowerShell جديد (غير متصل عبر SSH):
```powershell
$u = "$env:USERPROFILE\Downloads\Perfumia_Audio_Update"
ssh perfumia@172.23.160.151 "mkdir -p ~/audio-update"
scp "$u\voice_capture.py" "$u\app.py" "$u\run.sh" "$u\test_pi_record_start_stop.py" perfumia@172.23.160.151:~/audio-update/
ssh perfumia@172.23.160.151
```
أغلقي واجهة الكيوسك القديمة من الشاشة. إذا كانت معلقة بسبب Ctrl+Z، من جلسة SSH الأصلية افحصي jobs -l ثم أنهي المهمة الصحيحة؛ لا تستخدمي Ctrl+Z للإغلاق. تأكدي بـ pgrep -af 'app.py' أن التطبيق القديم مغلق. أوقفي تغذية المحركات أثناء التست، ولا تعيدي تشغيل hardware-agent في وضع live لمجرد اختبار الصوت.
```bash
cd ~/perfumia/device/raspberry-pi/kiosk
backup="$HOME/perfumia-kiosk-backup-$(date +%Y%m%d-%H%M%S)"
mkdir -p "$backup"
cp -a app.py voice_capture.py run.sh test_pi_record_start_stop.py "$backup/"
cp ~/audio-update/{app.py,voice_capture.py,run.sh,test_pi_record_start_stop.py} .
sudo apt install -y alsa-utils sox ffmpeg pipewire-bin
python3 -m py_compile app.py voice_capture.py
bash -n run.sh
python3 verify_kiosk.py
python3 -m unittest test_pi_record_start_stop test_pi_i2s_voice test_hybrid_default test_hybrid_voice test_isd1820_voice test_long_voice test_checkout_voice_contract test_api_client
wpctl status
wpctl set-volume @DEFAULT_AUDIO_SINK@ 1.0
wpctl set-mute @DEFAULT_AUDIO_SINK@ 0
bash run.sh
```
في حال تغير عنوان IP أو اسم مخرج PipeWire، استخدمي العنوان/الاسم الجديد. `wpctl inspect` على رقم السبيكر يظهر node.name. يمكن تشغيل `PERFUMIA_PIPEWIRE_PLAYBACK_TARGET=اسم_المخرج bash run.sh`. إذا كان المشغل القديم يفتح app.py مباشرة بدلاً من run.sh، شغلي launcher الصحيح أو حدّثي اختصار سطح المكتب باستخدام `bash install.sh --autostart` فقط إذا كنت تريدين التشغيل التلقائي. لا حاجة إلى reboot أو تعديل I2S.

## اختبار قبول فعلي
1. Record Voice، تحدثي 5–10 ثوانٍ ثم STOP. انتظري انتهاء المعالجة.
2. Play Voice: يجب سماع النسخة المحسنة من MAX98357A. لا يجب أن تحتاجي Terminal لكل تسجيل. جربي Delete ثم تسجيل جديد.
3. في SSH ثانٍ، قبل إنشاء الطلب: `ls -lt /tmp/perfumia-voice-*.wav` ثم `soxi` على الملف الأحدث. يجب أن تظهر المدة الفعلية وMono/48k/16-bit. `sox FILE -n stat` لا يجب أن يعطي Premature EOF.
4. باستخدام طلب تجريبي وبيئة دفع اختبارية، اضغطي CREATE ORDER. التطبيق الأصلي ينشئ VOICE ويرفع self.recorder.file إلى POST /user/orders/:orderId/personalization/voice مع x-guest-token. لا يبدأ checkout إلا بعد voiceReady=true. لا تستخدمي دفعاً حقيقياً أو تشغلي المحركات دون استعداد.
5. Backend يحفظ الصوت في private storage ويربط audioStoragePath بـ GiftMessage. بعد الدفع وتخصيص الطلب، مرحلة QR_SCANNING تربط QR موجوداً مسبقاً مع GiftMessage للطلب نفسه عبر POST /system/hardware/jobs/:jobId/box-qr. مجرد إنشاء الطلب ليس كافياً لربط QR غير مخصص.
6. امسحي الـ QR بعد الربط. افحصي GET /gift/:token على Backend؛ يجب أن يعود type=VOICE وaudioUrl غير فارغ. رابط الصوت الموقّع صالح ساعة واحدة ويعاد إنشاؤه عند طلب بيانات الهدية. واجهة صفحة المستلم يجب أن تعرض مشغل الصوت من audioUrl. لم تُرفق ملفات واجهة المستلم ولم يتم اختبار Railway أو عملية دفع أو scan حقيقي هنا.

## الرجوع للنسخة القديمة
أغلقي التطبيق أولاً ثم انسخي app.py وvoice_capture.py وrun.sh وملف الاختبار من مجلد النسخة الاحتياطية الذي أنشأته، ثم `bash run.sh`.

## التحقق المحلي
39 اختباراً نجحت على بيئة التطوير، مع SoX حقيقي على إشارة مصطنعة وعمليات ALSA/PipeWire وهمية. فحص تركيب Python وBash وفحص verify_kiosk ناجحة. لا يعني هذا أن الصوت الفعلي أو الخدمات المنشورة أو QR تم اختبارها على الرازبيري.
