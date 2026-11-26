# GRAPHICS ARCHITECTURE

## 1. المسار الرسومي
- **Renderer:** `THREE.WebGLRenderer` (WebGL2)، `antialias: false` (الـMSAA مكلف على iPhone مع Bloom؛ نعتمد على DPR العالي + عتبة bloom)، `powerPreference: 'high-performance'`، `outputColorSpace = SRGB`.
- **Tone mapping:** ACESFilmic مرة واحدة في `OutputPass` في نهاية السلسلة.
- **Post chain:** `RenderPass → UnrealBloomPass (نصف/ربع الدقة حسب الجودة، threshold مرتفع ~0.6 على قيم HDR) → GradePass (تدرج لوني سينمائي + Vignette + Grain خفيف) → OutputPass`.
  - "Selective Bloom" عمليًا: كل المواد غير المضيئة تبقى < العتبة؛ العناصر المضيئة تُعطى قيمًا HDR > 1. أرخص من طبقتي رسم ويعطي نفس النتيجة البصرية.
- **WebGPU/TSL:** غير مستخدم الآن (ADR-003). العقد `TimelineEngine` يسمح بتنفيذ بديل.

## 2. نظام الإحداثيات
- المحور `-Z` = المستقبل (إلى عمق الشاشة)، `+Z` = الماضي. `Y` = أعلى. التعرج على `X` (وتموج طفيف على `Y`).
- `worldS(day) = (day - anchorDay) × unitsPerDay` = المسافة على طول الخيط (باعتبار الخيط "مستقيمًا" في s ثم يُثنى).
- **Origin rebasing:** `anchorDay` = يوم مرجعي يُعاد ضبطه عندما يبتعد التركيز > 2000 وحدة → الأرقام المرسلة للـGPU تبقى صغيرة (دقة float32).
- **threadPath(s) → {x, y, z}:** دالة وحيدة (مجموع موجتين جيبيتين بأطوال موجية غير متناسبة كي لا يبدو التكرار): `x = 7·sin(s/23) + 3·sin(s/9.7 + 1.3)`، `y = 0.6·sin(s/31)`، `z = -s`. هي المصدر الوحيد لموقع الخيط والعلامات ومسار الكاميرا.

## 3. المقياس الزمني (Temporal Zoom)
- `zoom ∈ [0, 4]` مستمر: 0=يوم، 1=أسبوع، 2=شهر، 3=سنة، 4=عقد.
- `unitsPerDay(zoom)` لوغاريتمي-خطي بين المراسي: يوم: 6.0، أسبوع: 1.2، شهر: 0.3، سنة: 0.035، عقد: 0.0045 (≈ 10 سنوات في ~16 وحدة مرئية قريبة و~ 50 سنة حتى الأفق).
- ارتفاع الكاميرا ومسافتها يزيدان قليلًا مع التكبير (إحساس "الارتفاع لرؤية نطاق أوسع").
- **LOD الدلالي** (`layout/lod.ts`): عتبة أهمية مرئية حسب zoom: ≤1: الكل؛ 2: أهمية≥2 أو محطة أو فترة؛ 3: أهمية≥3 أو محطة/فترة؛ ≥3.5: محطات + أهمية≥4 + فترات ≥ 90 يومًا.
- **Clustering** (`layout/clustering.ts`): بعد LOD، عناصر متجاورة في s بمسافة < `minGap` (1.4 وحدة) تُدمج في تجمّع (بالترتيب الزمني — خوارزمية مسح خطي على مصفوفة مرتبة O(n)). التجمع يُرسم كعلامة مميزة مع عدد، والنقر عليه يطير ويكبّر حتى ينفك.
- **Labels** (`layout/labelPlacement.ts`): أولوية = محطة > أهمية > قرب من التركيز؛ Greedy: ترتيب حسب الأولوية، إسقاط مستطيل الشاشة، رفض المتقاطع؛ حد أقصى (12 هاتف/24 حاسوب)؛ Hysteresis بسيط (تلاشي opacity) لمنع الوميض.

## 4. مكونات المشهد
| المكون | التقنية | التكلفة |
|---|---|---|
| **Sky** | Mesh كروي داخلي بـshader تدرج عمودي (Midnight → Blue Graphite عند الأفق) + ضجيج نجمي ناعم | 1 draw |
| **Fog** | `FogExp2` بلون الأفق + تلاشي مخصص في shaders الخيط | — |
| **Floor / Light Field** | مستوى كبير تحت الخيط (y=-3.5) بـshader: شبكة نقطية دقيقة جدًا + مجموع إسهامات الـemitters اللونية `Σ cᵢ·Iᵢ / (1 + (d/rᵢ)²)²` → برك ضوء ملونة متداخلة | 1 draw، fill-heavy (يُقلَّل بالجودة) |
| **Thread** | `TubeGeometry`-like مبني يدويًا (حلقات 8 أضلاع) حول threadPath لنافذة `[s-120, s+900]`، يُعاد بناؤه فقط عند تجاوز عتبة؛ shader: نواة HDR + Fresnel حافة + تلوين من الـLight Field + تلاشي بالمسافة | 1 draw |
| **Thread Glow** | شريط Billboard عريض شفاف (additive) يتبع نفس المسار — هالة ناعمة | 1 draw |
| **Ruler ticks** | Instanced نقاط صغيرة عند حدود الشهور/السنوات حسب zoom | 1 draw |
| **Events** | `InstancedMesh` كرات منخفضة المضلعات + `InstancedMesh` هالات Billboard؛ سمات لكل instance: لون، شدة، نمط الحالة | 2 draws |
| **Milestones** | `InstancedMesh` ثماني أوجه (Octahedron) بلوري + عمود ضوئي رأسي Billboard | 2 draws |
| **Periods** | لكل فترة شريط أنبوبي أرفع موازٍ يحيط بالخيط بين البداية والنهاية + حلقتا نهاية؛ (عدد الفترات صغير) | n draws (حد أقصى مرئي 64) |
| **Clusters** | `InstancedMesh` حلقات مزدوجة | 1 draw |
| **Today Orb** | كرة Shader: Fresnel + توهج داخلي + نبض (sin بطيء) + هالة Billboard | 2 draws |
| **Radar Rings** | 4 حلقات أفقية (مستوى الخيط) shader حلقة ناعمة، مراحل زمنية متباعدة، تتوسع r: 0.8→26 وتتلاشى بـ(1-t)²؛ تشارك كـemitter نابض في Light Field | 4 draws |
| **Dust** | `Points` ~600–2500 جسيم (حسب الجودة) في حجم حول الكاميرا، يُضاء من Light Field، حركة بطيئة جدًا (shader-only) | 1 draw |
| **Dependency links** | عند تحديد عنصر: منحنيات قوسية خفيفة إلى تبعياته | ≤ 8 draws |

## 5. Light Field (التوهج المحيطي)
- `lighting/lightField.ts` يختار أقرب `N` emitters (N: low 8, medium 16, high 24, ultra 32) للتركيز الحالي من بين: العلامات المرئية (لون التصنيف، شدة حسب النوع/الأهمية)، الفترات (عدة نقاط على طولها)، كرة اليوم (أزرق كهربائي نابض).
- يُكتب في `uniform vec4 uEmitPos[N]` (xyz + radius) و`uniform vec4 uEmitCol[N]` (rgb + intensity) يتشاركها كل shader يحتاجها (كائن uniforms مشترك واحد).
- يُعاد الحساب فقط عند تغير المشهد أو تحرك التركيز > 0.5 وحدة.

## 6. الكاميرا (`camera/cameraRig.ts`)
- الحالة: `focusS` (موقع على الخيط)، `zoom`، `yaw` (ميل أفقي ±0.35 rad)، كلها **نوابض مخمدة حرجيًا** (critically damped) نحو أهداف.
- الموضع: `P = threadPath(focusS + back(zoom)) + up·h(zoom) + lateral(yaw)`؛ النظر: `L = smooth(threadPath(focusS - ahead(zoom)))`.
- **عطالة:** سرعة السحب عند الإفلات تتحول إلى سرعة `focusS` تتناقص أسيًا (friction).
- **الطيران (flyTo):** GSAP tween لهدفي `focusDay` و`zoom` بمنحنى `power3.inOut`، مع "قوس" ارتفاع إضافي للمسافات الكبيرة (يرتفع ثم يهبط — Cinematic). أي إدخال من المستخدم يلغي الطيران فورًا (المستخدم صاحب القرار).
- **السكون:** تنفس طفيف (±0.04 وحدة) بعد 3 ث خمول؛ معطل في Reduced Motion أو إن عطّله المستخدم.

## 7. الإدخال (`camera/gestureInput.ts`)
Pointer Events موحّدة (لمس + فأرة + قلم)، `touch-action: none` على اللوحة، تمييز النقر عن السحب بعتبة 6px/250ms، Pinch بمؤشرين. لوحة المفاتيح على `window` مع تجاهل حقول الإدخال. جميع المستمعين يُزالون في `dispose()`.

## 8. الجودة والأداء
| المستوى | DPR max | Bloom res | Light emitters | Dust | Floor |
|---|---|---|---|---|---|
| low | 1.0 | 1/4 | 8 | 500 | مبسّط |
| medium | 1.5 | 1/2 | 16 | 1200 | كامل |
| high | 2.0 | 1/2 | 24 | 2000 | كامل |
| ultra | 2.5 | 1 | 32 | 3000 | كامل |
- **auto** (افتراضي): يبدأ high على الهاتف، ultra على الحاسوب؛ `frameMonitor` يقيس متوسط زمن الإطار المتحرك (نافذة 2 ثانية)؛ > 22ms لفترة متواصلة ⇒ خفض مستوى؛ لا رفع تلقائي (يمنع التذبذب).
- الحلقة تتوقف عند `document.hidden`.
- لا تخصيص ذاكرة في الحلقة الساخنة (Vectors مُعاد استخدامها).
- **Disposal:** كل وحدة تُرجع `{ update?, dispose }`؛ المحرك يحتفظ بقائمة ويتخلص بترتيب عكسي (geometries, materials, render targets, listeners, GSAP tweens).

## 9. انتقال المسار الفرعي / السيناريو
`playTransition('enter')`: الكاميرا تنقضّ نحو العنصر (zoom-in + انخفاض) بينما Grade يرفع التعريض ثم يُظلم (0.55s) → يُستبدل المشهد → الكاميرا تبدأ من ارتفاع وتهبط (0.7s). `exit` معكوس. الكل في timeline GSAP واحد قابل للإلغاء.
