"""Translation-only layer for the PERFUMIA kiosk (AR / EN).

Arabic is Modern Standard Arabic. Public backend option values and request keys
are never translated before being submitted to the API.
"""
from __future__ import annotations
import re

LANG = "en"

AR = {
    "Keep your suggested message, customize it, or add your voice.": "اختاري الرسالة المقترحة، عدّلي كلماتها أو أضيفي تسجيلًا بصوتك",
    "Keep the suggested greeting, customize it, and optionally add voice.": "احتفظي بالرسالة المقترحة أو عدّليها وأضيفي صوتك إن أحببتِ",
    "Pay on this kiosk, or scan the QR with your phone.": "أكملي الدفع على الشاشة أو بهاتفك عبر رمز QR",
    "PAY HERE ON SCREEN": "ادفعي هنا على الشاشة",
    "Pay here on the kiosk, or scan securely on your phone": "ادفعي هنا على الشاشة أو امسحي الرمز بهاتفك",
    "THE GIFT OF A FEELING": "لأنها تستحق هدية تشبهها",
    "A scent for": "عطر يشبه",
    "their story.": "روحها",
    "Answer a few thoughtful questions and discover a fragrance made meaningful for someone special.": "بضع أسئلة بسيطة، ونكتشف معًا عطراً يناسب شخصيتها ويعبّر عنها",
    "START GIFT EXPERIENCE": "ابدأ رحلة الهدية",
    "PERSONAL  ·  ELEGANT  ·  YOURS": "هدية بعطرها، ولمستك الخاصة",
    "Checking live perfume collection…": "جارٍ تحميل العطور من السيرفر…",
    "No perfumes in stock right now": "لا توجد عطور متوفرة في المخزون حاليًا",
    "Collection connection unavailable": "تعذّر الاتصال بمجموعة العطور",
    "RETRY": "إعادة المحاولة",
    "PERFUMIA": "PERFUMIA",
    "A PERSONAL PERFUME JOURNEY": "رحلة لاختيار عطر يليق بها",
    "Who is this gift for?": "لمن نختار هذا العطر؟",
    "What are we celebrating?": "أي مناسبة نحتفل بها؟",
    "Choose your budget.": "ما الميزانية المناسبة؟",
    "Do you know their fragrance taste?": "هل تعرف العطور التي تحبها؟",
    "Which scents do they enjoy?": "أي العائلات العطرية تفضّل؟",
    "Which fragrance notes do they enjoy?": "أي النفحات أقرب إلى ذوقها؟",
    "Describe their personality.": "أي وصف يشبه شخصيتها؟",
    "How would you describe their style?": "أي أسلوب يعبّر عنها؟",
    "A little more about them.": "هل هناك تفاصيل تجعل الهدية أميز؟",
    "Their fragrance edit.": "عطور اختيرت لتناسب ذوقها",
    "Let's make it yours.": "بقيت لمساتك الأخيرة",
    "Make the gift personal.": "اكتب لها كلمات لا تُنسى",
    "Beautifully saved.": "أصبحت هديتك أقرب إليها",
    "Start with a name. Their age is optional.": "لنبدأ باسم صاحبة الهدية، وعمرها اختياري",
    "Select a moment, or skip if there's no special occasion.": "اختر المناسبة إن وُجدت، أو تابع مباشرة",
    "A comfortable maximum for the perfume itself.": "حدّد أعلى سعر مناسب للعطر",
    "Two paths, one beautifully personal gift.": "اختر ما إذا كنت تعرف الروائح التي تفضلها، أو دعنا نساعدك في اكتشافها",
    "Choose fragrance families they enjoy from our live collection.": "اختر الروائح الأقرب إلى ذوقها من مجموعتنا",
    "Choose any notes you know they enjoy. Optional.": "اختر نفحات تحبها، أو تابع من دون تحديد",
    "Optional · A thoughtful clue, not a known scent preference.": "صف شخصيتها لتقريب الاختيار، ويمكنك تخطّي السؤال",
    "This detail helps us personalize the recommendations.": "يساعدنا أسلوبها في الوصول إلى عطر أقرب لشخصيتها",
    "Optional touches help shape the perfect suggestion.": "تفاصيل صغيرة قد تصنع فرقًا كبيرًا، هذا السؤال اختياري",
    "Up to three real suggestions from the live collection.": "حتى ثلاثة عطور حقيقية من مجموعتنا، حسب اختياراتك",
    "A contact email is needed to save your order.": "أدخل بريدًا إلكترونيًا لإكمال الطلب",
    "Personal note or no message — the choice is yours.": "أضف رسالة من القلب، أو تابع من دون رسالة",
    "Your order was created and is awaiting payment.": "تم تسجيل طلب الهدية، والدفع لم يكتمل بعد",
    "01 / THE PERSON": "صاحبة الهدية",
    "02 / THE MOMENT": "المناسبة",
    "03 / YOUR BUDGET": "الميزانية",
    "04 / THEIR TASTE": "ذوقها العطري",
    "05 / SCENT FAMILIES": "عائلات الروائح",
    "06 / THE DETAILS": "النفحات المفضّلة",
    "05 / THEIR ESSENCE": "شخصيتها",
    "06 / PERSONAL STYLE": "أسلوبها",
    "07 / FINISHING TOUCH": "تفاصيل إضافية",
    "08 / YOUR EDIT": "ترشيحات العطور",
    "09 / YOUR DETAILS": "بيانات التواصل",
    "10 / YOUR MESSAGE": "كلمات من القلب",
    "11 / A NEW STORY": "هدية جديدة",
    "Every story": "هدية خاصة",
    "begins with someone.": "تبدأ من اسمها",
    "Celebrate the": "لأن اللحظات",
    "little things.": "تستحق عطرًا",
    "A beautiful choice,": "هدية تليق بها",
    "at your price.": "ضمن ميزانيتك",
    "Know their scent": "عطر تعرفه",
    "or explore it?": "أم اكتشاف جديد؟",
    "Follow their": "نفحات تحبها",
    "fragrance world.": "وتشبه ذوقها",
    "It's all in": "التميّز",
    "the notes.": "في التفاصيل",
    "Capture their": "لكل شخصية",
    "personality.": "عطر يليق بها",
    "Their signature": "أسلوبها الخاص",
    "sense of style.": "سرّ جاذبيتها",
    "The most personal": "تفاصيل صغيرة",
    "details matter.": "تصنع ذكرى",
    "Curated with": "اقتراحات قريبة",
    "care, just for you.": "من روحها",
    "The finishing": "لمستك",
    "touches.": "تُكمل الهدية",
    "Make it": "رسالة صغيرة",
    "personal.": "بمعنى كبير",
    "Your gift story": "هدية منتقاة",
    "beautifully begins.": "لأجلها",
    "CONTINUE": "متابعة",
    "CONTINUE · OPTIONAL": "متابعة دون اختيار",
    "←  BACK": "رجوع",
    "FIND THEIR SCENT": "اكتشف العطور المناسبة",
    "PERSONALIZE": "إكمال الهدية",
    "ADD GIFT MESSAGE": "إضافة رسالة للهدية",
    "CREATE ORDER": "إنشاء الطلب",
    "NEW EXPERIENCE": "تجربة جديدة",
    "CHANGE BUDGET": "تعديل الميزانية",
    "PREV": "السابق",
    "MORE": "التالي",
    "REFRESH COLLECTION": "تحديث المجموعة",
    "RETRY LIVE CATALOG": "إعادة تحميل العطور",
    "HELP ME DISCOVER": "ساعدني على الاختيار",
    "LIVE COLLECTION": "مجموعة العطور",
    "CATALOG CONNECTION": "الاتصال بالمجموعة",
    "PERSONALIZE THIS GIFT": "تخصيص الهدية",
    "RECIPIENT NAME  *": "اسم صاحبة الهدية *",
    "AGE (OPTIONAL)": "عمرها (اختياري)",
    "Tap to enter the name": "اضغط لإدخال الاسم",
    "You can leave this blank": "يمكنك تركه فارغًا",
    "MAXIMUM PERFUME PRICE": "الحد الأقصى لسعر العطر",
    "Adjust in $5 steps": "تغيير الميزانية بمقدار ٥ دولارات",
    "SCENTS TO AVOID (OPTIONAL)": "الروائح غير المفضّلة (اختياري)",
    "ONE LAST DETAIL (OPTIONAL)": "معلومات إضافية (اختياري)",
    "ANYTHING ELSE ABOUT THEM? (OPTIONAL)": "هل توجد تفاصيل أخرى عنها؟ (اختياري)",
    "Anything they dislike?": "هل هناك روائح لا تحبّها؟",
    "Anything else we should know?": "هل هناك شيء آخر ينبغي أن نعرفه؟",
    "Tell us a little about them": "أخبرنا بالمزيد عنها",
    "YOUR SCENT": "العطر المختار",
    "CONTACT EMAIL  *": "البريد الإلكتروني *",
    "PHONE (OPTIONAL)": "رقم الهاتف (اختياري)",
    "Enter your email address": "أدخل بريدك الإلكتروني",
    "Enter a phone number": "أدخل رقم الهاتف",
    "HOW WOULD YOU LIKE TO PERSONALIZE IT?": "رسالة جميلة للهدية، يمكنكِ تعديلها أو الاحتفاظ بها",
    "WRITTEN NOTE": "رسالة مكتوبة",
    "NO MESSAGE": "دون رسالة",
    "CUSTOM MESSAGE": "تعديل الرسالة",
    "REGENERATE AI": "اقتراح جديد بالذكاء الاصطناعي",
    "RECORD VOICE": "تسجيل رسالة صوتية",
    "STOP RECORDING": "إيقاف التسجيل",
    "PLAY VOICE": "استماع للتسجيل",
    "DELETE VOICE": "حذف التسجيل",
    "RETRY VOICE UPLOAD": "إعادة رفع التسجيل",
    "START STRIPE": "الدفع عبر Stripe",
    "CHECK PAYMENT": "التحقق من الدفع",
    "FULL DESCRIPTION": "وصف العطر",
    "PERFUME DETAILS": "تفاصيل العطر",
    "PAYMENT": "الدفع الآمن",
    "SECURE CHECKOUT": "الدفع الآمن",
    "HARDWARE PROGRESS": "مراحل تجهيز الهدية",
    "A personal greeting for her": "رسالة دافئة لصاحبة الهدية",
    "USE SUGGESTED": "الاحتفاظ بالمقترحة",
    "YOUR PERSONAL MESSAGE": "رسالتك إليها",
    "Tap to write your message": "اكتب لها كلمات من القلب",
    "Your chosen fragrance can be registered without adding a written message.": "يمكنك إنشاء الطلب دون كتابة رسالة.",
    "ORDER RESERVES STOCK · PAYMENT NOT YET COMPLETED": "تسجيل الطلب يحجز المخزون، والدفع لم يكتمل بعد",
    "ORDER NUMBER": "رقم الطلب",
    "Saved successfully. Payment has not been made yet.": "حُفظ الطلب بنجاح، والدفع لم يتم بعد.",
    "Birthday": "عيد ميلاد",
    "Anniversary": "ذكرى سنوية",
    "Thank you": "شكر وتقدير",
    "Just because": "من دون مناسبة",
    "A day worth celebrating": "يوم يستحق الاحتفال",
    "A meaningful moment": "ذكرى عزيزة",
    "A thoughtful gesture": "لفتة تقدير جميلة",
    "A lovely surprise": "مفاجأة لطيفة",
    "I know their taste": "أعرف الروائح التي تحبها",
    "Scents and notes they enjoy": "عندي فكرة عن عطورها المفضّلة",
    "Help me discover": "ساعدني أكتشف ذوقها",
    "Let personality guide us": "نبدأ بشخصيتها وأسلوبها",
    "Calm & gentle": "هادئة ولطيفة",
    "Bold & confident": "جريئة وواثقة",
    "Elegant & sophisticated": "أنيقة وراقية",
    "Cheerful & energetic": "مرحة ومفعمة بالحيوية",
    "Thoughtful, peaceful, kind": "هادئة ومتزنة",
    "Adventurous, self-assured": "مغامرة وواثقة بنفسها",
    "Refined, graceful": "راقية ومتألقة",
    "Bright, playful, lively": "محبّة للحياة ومفعمة بالنشاط",
    "Classic & timeless": "تحبّ الأناقة الكلاسيكية",
    "Simple & minimal": "تفضّل البساطة والهدوء",
    "Modern & trendy": "تحبّ اللمسات العصرية",
    "Creative & expressive": "تحبّ الأسلوب المميّز",
    "Polished, traditional style": "أناقة كلاسيكية",
    "Understated, effortless style": "أناقة بسيطة",
    "Fresh, contemporary style": "ذوق عصري ومتجدّد",
    "Distinctive, playful style": "أسلوب مبتكر ولافت",
    "Floral": "زهري",
    "Woody": "خشبي",
    "Fresh": "منعش",
    "Oriental": "شرقي",
    "Amber": "عنبري",
    "Citrus": "حمضي",
    "Fruity": "فاكهي",
    "Gourmand": "حلو",
    "Aquatic": "مائي",
    "Musky": "مسكي",
    "Spicy": "حار / توابلي",
    "Rose": "ورد",
    "Jasmine": "ياسمين",
    "Oud": "عود",
    "Vanilla": "فانيلا",
    "Musk": "مسك",
    "Sandalwood": "خشب الصندل",
    "Bergamot": "برغموت",
    "Patchouli": "باتشولي",
    "Lavender": "لافندر",
    "RECIPIENT NAME": "اسم صاحبة الهدية",
    "RECIPIENT AGE": "عمر صاحبة الهدية",
    "SCENTS TO AVOID": "الروائح غير المفضّلة",
    "MORE DETAILS": "تفاصيل إضافية",
    "CONTACT EMAIL": "البريد الإلكتروني",
    "CONTACT PHONE": "رقم الهاتف",
    "TYPE HERE": "اكتب هنا",
    "Tap the keys below...": "اكتب باستخدام لوحة المفاتيح…",
    "CANCEL": "إلغاء",
    "SPACE": "مسافة",
    "DONE ✓": "تم ✓",
    "Curating their fragrance edit…": "جارٍ اختيار العطور المناسبة…",
    "Registering your gift…": "جارٍ إنشاء طلب الهدية…",
    "Please enter the recipient's name.": "اكتب اسم صاحبة الهدية للمتابعة",
    "Age must be between 1 and 120.": "يجب أن يكون العمر بين ١ و١٢٠.",
    "Choose one of the two paths to continue.": "اختر طريقة التعرّف إلى الذوق العطري.",
    "Please enter a valid contact email.": "يرجى إدخال بريد إلكتروني صحيح.",
    "Write your message or select No message.": "اكتب رسالة، أو اختر المتابعة دون رسالة.",
    "No perfume selected. Go back to refine your preferences.": "اختر عطرًا، أو ارجع لتعديل اختياراتك.",
    "Select a fragrance first.": "يرجى اختيار العطر أولًا.",
    "You can select up to 20 options": "يمكنك اختيار حتى ٢٠ خيارًا.",
    "No matching perfumes are in stock within this budget. Try adjusting the amount or fragrance clues.": "لا توجد عطور متوفرة تناسب الميزانية والاختيارات. جرّب تعديلها.",
    "Loading fragrance families from the published PERFUMIA collection. You may continue without selecting.": "جارٍ تحميل العائلات العطرية من PERFUMIA. ممكن تتابعوا بدون تحديدها.",
    "Loading fragrance notes from the published PERFUMIA collection. You may continue without selecting.": "جارٍ تحميل النوتات من PERFUMIA. ممكن تتابعوا بدون تحديدها.",
    "Could not connect to the live PERFUMIA catalog. Check Wi-Fi and Railway, then tap RETRY. You can still continue without a selection.": "تعذّر الاتصال بمجموعة العطور. تأكدوا من الإنترنت ثم اضغطوا إعادة المحاولة. ممكن تكملوا بدون اختيارات.",
    "BROWSE THE COLLECTION": "تصفّح مجموعة العطور",
    "Explore our fragrances": "اكتشف مجموعة العطور",
    "Real perfumes from our collection. Stock status is shown on each card.": "تصفّح عطورنا، وتحقق من توفر كل عطر في المخزون.",
    "PERFUME COLLECTION": "مجموعة العطور",
    "Discover the": "عطور مميزة",
    "fragrance edit.": "لكل حكاية",
    "COLLECTION": "المجموعة",
    "IN STOCK": "متوفر",
    "OUT OF STOCK": "غير متوفر",
    "BACK": "رجوع",
    "Loading perfumes from the published PERFUMIA API…": "جارٍ تحميل العطور من الخادم…",
    "Cannot load perfumes. Check the Railway connection and retry.": "تعذّر تحميل العطور. تحقق من الاتصال وأعد المحاولة.",
    "The published API returned no active perfumes. Check the Railway deployment and its database.": "لم يعرض الخادم أي عطور نشطة. تحقق من قاعدة بيانات الإنتاج.",
    "Fruity Amber": "فاكهي عنبري",
    "Fruity Gourmand": "فاكهي حلو",
    "Floral Fruity": "زهري فاكهي",
    "Floral Amber": "زهري عنبري",
    "citrus": "حمضيات",
    "fruits": "فواكه",
    "amber": "عنبر",
    "rose": "ورد",
    "red berries": "توت أحمر",
    "musk": "مسك",
    "vanilla": "فانيلا",
    "pistachio": "فستق",
    "candy": "حلوى",
    "jasmine": "ياسمين",
    "wood": "خشب",
    "Could not connect to Railway": "تعذّر الاتصال بالخادم",
    "THOUGHTFULLY YOURS": "THOUGHTFULLY YOURS",
    "THE EXPERIENCE": "رحلة الهدية",
    "AI-POWERED MATCHES": "ترشيحات مختارة بالذكاء الاصطناعي",
    "RULE-BASED MATCHES": "ترشيحات بنظام المطابقة",
}

def has_arabic(value: str) -> bool:
    return any("\u0600" <= ch <= "\u06ff" for ch in str(value))


def tr(value: str, language: str | None = None) -> str:
    """Translate visual copy only. The API always receives English source values."""
    if language is None:
        language = LANG
    if language != "ar":
        return value
    value = str(value)
    if value in AR:
        return AR[value]
    m = re.fullmatch(r"(\d+) perfumes\s*·\s*(\d+) in stock", value)
    if m:
        return f"إجمالي العطور {m.group(1)}، والمتوفر {m.group(2)}"
    m = re.fullmatch(r"Catalog:\s*(\d+)\s*·\s*In stock:\s*(\d+)", value)
    if m:
        return f"إجمالي العطور {m.group(1)}، والمتوفر {m.group(2)}"
    if value.startswith("STEP  "):
        numbers = re.findall(r"\d+", value)
        return f"الخطوة {int(numbers[0])} من {int(numbers[1])}" if len(numbers) >= 2 else "الخطوة التالية"
    m = re.fullmatch(r"Live collection · (\d+) available perfumes", value)
    if m:
        return f"العطور المتوفرة الآن: {m.group(1)}"
    m = re.fullmatch(r"(\d+) selected\s*·\s*page\s*(\d+)\s*/\s*(\d+)", value)
    if m:
        return f"المحدّد {m.group(1)}، الصفحة {m.group(2)} من {m.group(3)}"
    if value.startswith("Railway returned "):
        return "لم يُرجع السيرفر عطورًا نشطة. راجع إعدادات Railway وقاعدة بيانات الإنتاج."
    if value.startswith("Our ") and "do not have" in value:
        return "لا توجد بيانات لهذه الخيارات الآن. يمكنك المتابعة دون اختيار."
    return value


# Directionality controls used only when *painting* Arabic text.
# RLM is a strong RTL character. Putting it after trailing neutral marks
# (… , : -) keeps those marks at the visual END of the Arabic sentence.
# The controls are never added to API payloads or stored keyboard values.
RLM = "\u200f"


def paint_text(value: str, language: str | None = None) -> str:
    """Return a correctly anchored RTL paragraph for Qt's QPainter.drawText.

    Calls display_text first, then wraps only Arabic in strong RTL markers.
    Qt on some Raspberry Pi distributions otherwise displays a trailing
    ellipsis at the *start* of a right-aligned Arabic paragraph.
    """
    localized = display_text(str(value), language)
    if (language or LANG) != "ar" or not has_arabic(localized):
        return localized
    return RLM + localized.strip(RLM) + RLM


def display_text(value: str, language: str | None = None) -> str:
    """Return localized UI copy with safe punctuation for an RTL Qt paragraph.

    Does not modify canonical API payloads or touch keyboard input.
    The painter controls the base direction independently of alignment.
    """
    localized = tr(value, language)
    if (language or LANG) != "ar" or not has_arabic(localized):
        return localized
    # Normalize ASCII three-dot loading indicators to a SINGLE Unicode
    # ellipsis. An old expression removed only the final dot in "...",
    # leaving ".." that appeared at the wrong side on RTL screens.
    localized = re.sub(r"\s*\.{2,}\s*$", "…", localized)
    # Avoid an unnecessary trailing Latin full stop in ordinary Arabic copy,
    # but retain genuine ellipses and Arabic punctuation.
    localized = re.sub(r"\s*[.·]\s*$", "", localized)
    return localized.replace(" · ", "، ")


# Full standard Arabic typing rows, arranged right-to-left on the touch screen.
# The ligature «لا» is intentionally a single touch target that inserts two chars.
ARABIC_KEYBOARD_ROWS = (
    ("ض", "ص", "ث", "ق", "ف", "غ", "ع", "ه", "خ", "ح", "ج", "د"),
    ("ش", "س", "ي", "ب", "ل", "ا", "ت", "ن", "م", "ك", "ط"),
    ("ئ", "ء", "ؤ", "ر", "لا", "ى", "ة", "و", "ز", "ظ", "ذ"),
)


def keyboard_rows(language: str, *, symbols: bool = False, numeric: bool = False):
    """Rows in insertion order; display as RTL only for Arabic letter rows."""
    if numeric:
        return (tuple("1234567890"),)
    if symbols:
        return (tuple("1234567890"), tuple("@.-_/:;!?+"), tuple("#$%&*()'\"="))
    if language == "ar":
        return ARABIC_KEYBOARD_ROWS
    return (tuple("qwertyuiop"), tuple("asdfghjkl"), tuple("zxcvbnm"))
