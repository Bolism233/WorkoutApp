import type { Exercise, Gear, LoadKind, Muscle, Routine, Settings } from "../engine/types";
import { GEAR, MUSCLES } from "../engine/types";
import type { Stretch, StretchArea } from "../engine/stretch";
import { PRESETS, catalogExercises, starterExercises, starterRoutines } from "../engine/seed";

/**
 * English and Simplified Chinese. UI text is written in English and looked up here; anything the
 * person typed themselves (a custom exercise, a renamed routine, an edited warm-up item) is shown as typed.
 */
export type Lang = "en" | "zh";

let lang: Lang = "en";
export const getLang = () => lang;
export function deviceLang(): Lang {
  try {
    return navigator.language?.toLowerCase().startsWith("zh") ? "zh" : "en";
  } catch {
    return "en";
  }
}
export function setLang(s: Settings) {
  lang = s.language ?? deviceLang();
  try {
    document.documentElement.lang = lang === "zh" ? "zh-CN" : "en";
  } catch {
    /* not in a browser */
  }
}
export const locale = () => (lang === "zh" ? "zh-CN" : "en-US");

const ZH: Record<string, string> = {
  "Search exercises": "搜索动作", "No exercise matches that. Try another word, or make a new exercise.": "没有找到这个动作。换个词试试，或者新建一个动作。",
  Pull: "拉", Push: "推", Legs: "腿", "Core and carries": "核心与负重行走", Other: "其他",
  // history: adding sets afterwards, logging a past workout
  "Add set": "添加一组", "Warm-up set": "热身组", "No sets were logged yet. Add them below.": "还没有记录任何一组。可以在下面添加。",
  "Log a past workout": "补记一次训练", "For a workout you did but didn't log. You can add the sets next.": "补记一次做过但没有记录的训练。接下来可以添加每一组。",
  Next: "下一个", Cancel: "取消", Date: "日期", "Start time": "开始时间",
  "Pick a date and a start time.": "请选择日期和开始时间。", "That time hasn't happened yet. Pick today or an earlier day.": "这个时间还没到。请选择今天或更早的日期。",
  // backup
  Backup: "备份", "Copy a backup and keep it somewhere safe, like a note or an email to yourself.": "复制备份，并存放在安全的地方，比如备忘录或发给自己的邮件。",
  "Copy backup": "复制备份", "Restore from backup": "从备份恢复",
  "Paste your backup here": "在这里粘贴备份", Restore: "恢复", "Backup restored": "备份已恢复", "Restore this backup?": "恢复这个备份？",
  "Version {v}": "版本 {v}",
  "From {d} · {n} workouts, {r} routines": "来自 {d} · {n} 次训练，{r} 个训练计划",
  "Your routines, exercises and settings are replaced by the backup's. Workouts in the backup come back; workouts added since are kept.": "你的训练计划、动作和设置会被备份里的替换。备份里的训练会恢复；之后新增的训练会保留。",
  "Copied {kb} KB. If pasting says only part was pasted, press and hold in the box, choose Select all, then Copy.": "已复制 {kb} KB。如果粘贴时提示只粘贴了一部分，请在框内长按，选择“全选”，再点“复制”。",
  "Only {got} of {total} characters were pasted. Copy it again, or select all the text in the box and copy it by hand.": "只粘贴了 {total} 个字符中的 {got} 个。请重新复制，或在框内全选文字后手动复制。",
  "Your phone didn't allow copying. Press and hold in the box, choose Select all, then Copy. It is {kb} KB.": "手机不允许自动复制。请在框内长按，选择“全选”，再点“复制”。共 {kb} KB。",
  "Only part of the backup was pasted. Copy it again and paste the whole text.": "只粘贴了备份的一部分。请重新复制，并粘贴完整的文字。",
  "Nothing was pasted.": "没有粘贴任何内容。",
  "That doesn't look like a backup. It starts with: {start}": "这看起来不是备份。它的开头是：{start}",
  "That isn't a backup from this app.": "这不是本应用的备份。", "This backup is missing some data.": "这个备份缺少部分数据。",
  "Finish the workout in progress first": "请先结束正在进行的训练",
  // import from video
  "Import from video": "从视频导入", "Paste a video link or an import code.": "粘贴视频链接或导入代码。",
  "Video link": "视频链接", "Paste a video link": "粘贴视频链接", Analyse: "分析", "Analysing…": "正在分析…", "Analyse again": "重新分析",
  "Recent analyses": "最近的分析", Ready: "已完成", "Ready · no screenshots": "已完成 · 无截图", "Getting screenshots {n} of {total}…": "正在获取截图 {n}/{total}…",
  "Opening…": "正在打开…", "or paste an import code": "或粘贴导入代码",
  "Paste a YouTube or TikTok link.": "请粘贴 YouTube 或 TikTok 链接。",
  "Douyin isn't supported here; use the PC script.": "这里不支持抖音，请用电脑上的脚本。",
  "Instagram isn't supported here; use the PC script.": "这里不支持 Instagram，请用电脑上的脚本。",
  "That's 20 analyses today. Try again tomorrow.": "今天已经分析了 20 次，请明天再试。",
  "The video is {minutes} minutes long; the limit is 20. Use the PC script.": "视频时长 {minutes} 分钟，上限是 20 分钟。请用电脑上的脚本。",
  "Couldn't download the video.": "无法下载这个视频。", "The analysis failed (Gemini).": "分析失败（Gemini）。",
  "No exercises found in the video.": "视频里没有找到训练动作。",
  "That analysis is gone (they're kept for 7 days).": "这条分析已经不在了（只保留 7 天）。",
  "Reconnect Video import in claude.ai Settings → Connectors.": "请在 claude.ai 的“设置 → 连接器”中重新连接 Video import。",
  "Open the app in Claude and add the Video import connector.": "请在 Claude 中打开本应用，并添加 Video import 连接器。",
  "Couldn't reach Video import ({code}). Try again.": "无法连接 Video import（{code}）。请重试。",
  "Import code": "导入代码", "Paste your import code here": "在这里粘贴导入代码", Import: "导入",
  "Matched: {name}": "已匹配：{name}", "Add as new": "作为新动作添加", "Use {name}": "使用{name}",
  "The video didn't say how many sets or reps. Check these.": "视频没有说明组数或次数，请检查。",
  "Add routine ({n} exercises)": "添加训练计划（{n} 个动作）",
  "reps from": "最少次数", "reps to": "最多次数", "seconds from": "最少秒数", "seconds to": "最多秒数", "rest (s)": "休息（秒）",
  "From the video": "来自视频", "Coach's cues": "教练要点", "Common mistakes": "常见错误",
  "Screenshots from imported videos aren't included.": "备份不包含导入视频的截图。",
  "Only part of the import code was pasted. Copy it again and paste the whole text.": "只粘贴了导入代码的一部分。请重新复制，并粘贴完整的文字。",
  "That doesn't look like an import code. It starts with: {start}": "这看起来不是导入代码。它的开头是：{start}",
  "That isn't an import code from video2routine.": "这不是 video2routine 生成的导入代码。",
  "This video has no exercises to import.": "这个视频里没有可以导入的动作。",
  // navigation and home
  "How the stretch looks": "拉伸动作示意", Today: "今天", History: "记录", Routines: "训练计划", Setup: "设置", Workout: "训练",
  "In progress": "进行中", "{n} sets logged so far": "已记录 {n} 组", "Resume workout": "继续训练",
  "Next in your rotation": "下一个训练", "Start workout": "开始训练", "Do a different routine": "换一个训练计划",
  Recent: "最近", "Choose a routine": "选择训练计划", "{n} exercises": "{n} 个动作",
  // workout header and flow
  Previous: "上一个", "Back to today": "返回今日", Finish: "结束", "Warm-up · {a} of {b}": "热身 · {a}/{b}", "Exercise {a} of {b}": "第 {a}/{b} 个动作",
  "{n} done": "已完成 {n}", "Next · ": "下一个 · ", "Last one": "最后一个", Upcoming: "接下来",
  "Today's workout": "今天的训练", "Warm-up": "热身", Done: "完成", Now: "当前", Superset: "超级组",
  "Tap any exercise to do it now. Skip or swap from the exercise's More button.": "点击任意动作即可现在做。跳过或替换请用动作里的“更多”。",
  "Finish now?": "现在结束？", "{n} exercise isn't finished. It won't count against your progress.": "还有 {n} 个动作没做完，不会影响你的进度。",
  "{n} exercises aren't finished. They won't count against your progress.": "还有 {n} 个动作没做完，不会影响你的进度。",
  "Finish workout": "结束训练", "Keep going": "继续",
  // warm-up stage
  "Done · next": "完成 · 下一个", "Warmed up": "热身完成", "Every item is crossed off.": "所有项目都已完成。",
  Undo: "撤销", "Skip warm-up": "跳过热身", "Start lifting": "开始训练",
  // exercise stage
  "Superset · round {a} of {b}": "超级组 · 第 {a}/{b} 轮", "How to": "动作要领", "Instead of {name} · ": "替代 {name} · ",
  "Skipped today": "今天已跳过", "Warm-up set {a} of {b}": "热身组 {a}/{b}", "Set {a} of {b}": "第 {a}/{b} 组",
  "Light set · ": "轻重量 · ", " to warm up": " 用来热身", Target: "目标", range: "范围", "Up a step since last time": "比上次加了一档",
  "Last time": "上次", Load: "装片", Continue: "继续", "Log warm-up": "记录热身组", Log: "记录",
  "Hide adjust": "收起调整", Adjust: "调整", More: "更多", "Skip warm-up sets": "跳过热身组",
  "Swap for today": "今天替换", "Your routine stays the same": "训练计划不会改变", "Back to {name}": "换回 {name}",
  "Skip today": "今天跳过", "Won't count against progress": "不会影响进度",
  "Almost there": "快完成了", "All exercises done": "所有动作已完成", "{n} sets logged": "已记录 {n} 组", " · {n} still open": " · 还剩 {n} 个",
  "Back to {name} ": "回到 {name}",
  // rest
  "Rest over": "休息结束", Rest: "休息", Go: "开始", "Start set": "开始这组", "Skip rest": "跳过休息", "Up next": "接下来",
  "Undo last set": "撤销上一组", "Same setup": "器械不用变", "Warm-up set · {s}": "热身组 · {s}", "Set {a} of {b} · {s}": "第 {a}/{b} 组 · {s}",
  "Load {p}": "装片 {p}", "Load {n} lb": "装 {n} 磅", "{band} band": "{band}弹力带", "Vest with {n} bars ({lb} lb)": "背心装 {n} 根（{lb} 磅）",
  "Vest off": "不穿背心", "Dumbbells at {n} lb": "哑铃 {n} 磅", "No equipment": "不需要器械",
  // hints
  "Top of your equipment: {more}, or try {harder}": "已到器械上限：{more}，或者试试{harder}",
  "Top of your equipment: {more}, or add a 4th set": "已到器械上限：{more}，或者加第 4 组",
  "add 5 s per set": "每组加 5 秒", "add a rep per set": "每组加 1 次",
  // summary
  "Workout done": "训练完成", sets: "组", minutes: "分钟", "Moving up next time": "下次加重",
  "Nothing yet. Same loads next time, aiming for more reps.": "这次没有。下次同样重量，争取多做几次。",
  // history
  "Finished workouts show up here.": "完成的训练会显示在这里。", "Progress by exercise": "各动作进度",
  Incomplete: "未完成", "{d} · {m} min · {s} sets": "{d} · {m} 分钟 · {s} 组", "No sets were logged.": "没有记录任何组。",
  Progress: "进度", Edit: "编辑", swap: "替换", "Edit set": "编辑这一组", "{name}. Targets recalculate after you save.": "{name}。保存后会重新计算目标。",
  Save: "保存", "Set deleted": "已删除这一组", "Delete set": "删除这一组", "Best working set per workout, in {unit}. Warm-ups left out.": "每次训练的最好一组，单位：{unit}。不含热身组。",
  "No working sets yet.": "还没有正式组。", "Every workout": "每次训练", incomplete: "未完成",
  lb: "磅", band: "弹力带", seconds: "秒", reps: "次", s: "秒", "lb each": "磅 每只", "lb vest": "磅 背心", "No vest": "不穿背心", Skip: "跳过",
  // routines
  "Your rotation runs top to bottom, then starts again.": "训练计划从上到下轮流进行，然后重新开始。",
  "New routine": "新建训练计划", "Start from a preset and adjust it, or build your own.": "从预设开始再调整，或者自己从头建。",
  "Blank routine": "空白训练计划", "Routine name": "训练计划名称", "Create blank": "创建空白计划",
  Rename: "重命名", Remove: "移除", "Move up": "上移", "Move down": "下移", "Split superset": "拆开超级组",
  "Superset with next": "和下一个组成超级组", "Add exercise": "添加动作", "Edit warm-up checklist": "编辑热身清单",
  "Delete workout": "删除这次训练", "Delete this workout?": "删除这次训练？", "Keep it": "保留",
  "It is removed from your history and progress charts, and targets go back to your earlier workouts. This can't be undone.": "这次训练会从记录和进度图中移除，目标会回到之前的训练。此操作无法撤销。",
  "Unsaved changes": "有未保存的修改", Discard: "放弃修改", "Save changes?": "保存修改？", "Keep editing": "继续编辑",
  "You changed this routine but haven't saved it.": "你修改了这个训练计划，但还没有保存。",
  "Delete this routine?": "删除这个训练计划？", "Its past workouts stay in History.": "它过去的训练仍保留在记录中。",
  "Delete routine": "删除训练计划", "Warm-up checklist": "热身清单", "One item per line.": "每行一项。",
  "New exercise": "新动作", "Edit exercise": "编辑动作", Name: "名称", "Measured in": "计量方式",
  Reps: "次数", Seconds: "秒数", Sets: "组数", "Range from": "范围从", to: "到", "Rest (seconds)": "休息（秒）", Type: "类型",
  Compound: "复合动作", Accessory: "辅助动作", "Hold or carry": "静力或负重行走",
  "Muscles · tap once for primary, twice for also works": "肌肉 · 点一次为主要，点两次为辅助",
  "Starting load (used until you log it)": "起始重量（记录前使用）", "Add to routine": "加入训练计划",
  "{a} × {b}–{c}{u} · rest {r} s": "{a} × {b}–{c}{u} · 休息 {r} 秒",
  Cable: "龙门架", Dumbbell: "哑铃", Band: "弹力带", Vest: "负重背心", Bodyweight: "自重",
  // setup
  Palette: "配色", Warm: "暖色", Monochrome: "黑白", Muted: "柔和", Sage: "鼠尾草绿", Harbor: "港湾蓝", Rosewood: "玫瑰木", Appearance: "外观", Light: "浅色", Dark: "深色", System: "跟随系统", "System follows your phone's light or dark setting.": "选择“跟随系统”时，会随手机的浅色或深色设置切换。",
  "Warm-ups": "热身", "Ramp-up sets before the first heavy lift": "第一个大重量动作前的热身组",
  "Default rest for new exercises": "新动作的默认休息时间", "Holds and carries": "静力与负重行走",
  "Dumbbells up to": "哑铃最大重量", "Dumbbell steps": "哑铃每档重量", "Vest bars ({n} lb each)": "背心配重条（每根 {n} 磅）", bars: "根",
  "Cable plates: {p} lb · Bands: {b}": "龙门架配重片：{p} 磅 · 弹力带：{b}",
  "Saved online": "已在线保存", "Connecting…": "连接中…", "Offline · saved on this phone, will sync later": "离线 · 已保存在手机上，稍后同步",
  "Saved on this phone only (open in Claude while signed in to sync)": "只保存在这部手机上（登录 Claude 后打开即可同步）",
  "Weights in pounds. Add this page to your home screen from the browser menu.": "重量单位为磅。可以通过浏览器菜单把这个页面添加到主屏幕。",
  Language: "语言",
  // places and equipment
  "Where you train": "训练地点", Home: "家", Gym: "健身房",
  "Tap what you have here. A sturdy box or step counts as a bench.": "点选这里有的器械。稳固的箱子或台阶也算训练凳。",
  "Needs equipment you don't have at home": "需要家里没有的器械", "Needs equipment you don't have at the gym": "需要健身房没有的器械",
  "Weights at home": "家里的重量", "Weights at the gym": "健身房的重量",
  "Cable stack up to": "龙门架最大重量", "Cable stack steps": "龙门架每档重量",
  "Cable, dumbbell, barbell and machine targets are kept separately for home and the gym.": "龙门架、哑铃、杠铃和固定器械的目标按家和健身房分开记录。",
  "with the bar": "含杠铃杆", "Empty bar": "空杠", "{p} each side": "每边 {p}", "Load {p} on each side": "每边装 {p}", "Set the machine to {n} lb": "器械重量调到 {n} 磅",
  Barbell: "杠铃", Machine: "固定器械", "Leg machines": "腿部器械", "Bar weight": "杠铃杆重量", "Barbell up to": "杠铃最大重量", "Barbell steps": "杠铃每档重量",
  "Leg press up to": "腿举机最大重量", "Leg press steps": "腿举机每档重量", "Leg extension up to": "腿屈伸机最大重量", "Leg extension steps": "腿屈伸机每档重量",
  "Leg curl up to": "腿弯举机最大重量", "Leg curl steps": "腿弯举机每档重量",
  "Set the stack to {n} lb": "插销插到 {n} 磅",
  "First time with this at the gym. Tap Adjust to find your weight.": "第一次在健身房做这个动作。点“调整”找到合适的重量。",
  "First time with this at home. Tap Adjust to find your weight.": "第一次在家做这个动作。点“调整”找到合适的重量。",
  or: "或", "{g}, you have this": "{g}，这里有", "{g}, not here": "{g}，这里没有",
  "Equipment it needs": "需要的器械", "All needed": "全部都要", "Any one is enough": "有一个就行", "Weight type": "重量类型",
  // how-to
  "Side": "侧面", "From above": "俯视", "View": "视角", "How the movement looks from above, start to finish": "俯视角度下动作从开始到结束的样子",
  "Watch a demo video": "观看示范视频", "No muscles set for this exercise yet. Add them in Routines by tapping the exercise.": "这个动作还没有设置肌肉。可以在训练计划里点这个动作添加。",
  // stretching
  Stretch: "拉伸", "Pick an area to loosen up.": "选一个想放松的部位。", "Full body": "全身",
  // muscle group labels on the body diagram
  Neck: "颈部", Shoulders: "肩部", Chest: "胸部", Arms: "手臂", Core: "核心", Hips: "髋部", Quads: "股四头肌",
  Calves: "小腿", "Upper back": "上背部", "Lower back": "下背部", Glutes: "臀部", Hamstrings: "腘绳肌",
  "About {n} min": "约 {n} 分钟", "Hold each": "每个保持", "{n} s": "{n} 秒", "{n} s each side": "每侧 {n} 秒",
  Start: "开始", "Stretch {a} of {b}": "第 {a}/{b} 个拉伸", "Left side": "左侧", "Right side": "右侧",
  "Get ready": "准备", "Switch sides": "换另一侧", Pause: "暂停", Resume: "继续", End: "结束", Paused: "已暂停",
  "All done": "全部完成", "{area} · {n} min": "{area} · {n} 分钟", "Back to stretches": "返回拉伸",
  Primary: "主要", "Also works": "辅助", Front: "正面", Back: "背面", "Body side": "身体正反面", Close: "关闭",
};

/** Look up UI text; {name} placeholders are filled from params. */
export function t(en: string, params: Record<string, string | number> = {}): string {
  const s = lang === "zh" ? ZH[en] ?? en : en;
  return s.replace(/\{(\w+)\}/g, (_, k: string) => String(params[k] ?? `{${k}}`));
}

// ---- exercise content ----

const EX_ZH: Record<string, { name: string; cues: string[]; harder?: string }> = {
  "cable-row": { name: "坐姿龙门架划船", cues: ["坐直，把把手拉向腹部", "夹紧肩胛骨，然后让它们向前伸展", "身体保持不动，不要借力摇晃"] },
  "lat-pulldown": { name: "跪姿高位下拉", cues: ["面向龙门架跪下，手臂完全伸直向上", "手肘往下拉到肋骨两侧", "身体只微微后仰，慢慢放回"] },
  "db-row": { name: "单臂哑铃划船", cues: ["背部平直，另一只手撑在凳子或膝盖上", "把哑铃拉向髋部，而不是胸口", "放下到手臂完全伸直"], harder: "顶端停 2 秒" },
  "face-pull": { name: "绳索面拉", cues: ["把龙门架调到脸的高度，用绳索把手", "拉向眼睛，手肘抬高并向外打开", "结束时指关节朝后"] },
  "band-pull-apart": { name: "弹力带拉开", cues: ["手臂伸直举在面前，和肩同高", "向两侧打开手臂，把弹力带拉到胸前", "慢慢回位，肩膀保持下沉"], harder: "完全拉开时停 2 秒" },
  "vest-split-squat": { name: "负重背心分腿蹲", cues: ["前后脚站开，前脚跟踩稳", "后膝盖垂直往地面落", "用前脚发力站起"], harder: "后脚抬高的分腿蹲" },
  "pull-through": { name: "龙门架髋部拉伸", cues: ["背对低位龙门架，绳索从两腿间穿过", "背部平直，臀部向后推", "靠夹紧臀部站直，不要向后仰"] },
  woodchop: { name: "龙门架伐木", cues: ["龙门架放在一侧高处，两脚比肩宽", "向斜下方拉到另一侧髋部", "髋部和胸口一起转动，手臂保持伸直"] },
  "farmer-carry": { name: "农夫行走", cues: ["双手提重哑铃放在身体两侧", "站直，肩膀下沉后收", "小步稳步走，不要让哑铃晃动"], harder: "单手提哑铃行走" },
  "vest-step-up": { name: "负重背心登阶", cues: ["整个脚掌踩在稳固的箱子或台阶上", "用上面的腿发力站上去，不要用下面的脚蹬", "慢慢走下来"] },
  "vest-push-up": { name: "俯卧撑", cues: ["双手略宽于肩，身体保持一条直线", "下降到胸口离地约一拳", "手肘和身体约成 45°"], harder: "哑铃深度俯卧撑" },
  "cable-chest-press": { name: "龙门架站姿推胸", cues: ["背对与胸同高的龙门架，前后脚站", "向前推到手臂伸直", "有控制地把手收回到胸前"] },
  "db-ohp": { name: "哑铃站姿推举", cues: ["哑铃放在肩上，肋骨收紧", "垂直向上推到手臂伸直", "不要靠拱腰来完成"], harder: "单臂推举，3 秒下放" },
  "straight-arm-pulldown": { name: "直臂下压", cues: ["高位龙门架，髋部微微前屈", "手臂几乎伸直", "把把手划弧线压到大腿前"] },
  "pull-up": { name: "引体向上", cues: ["正握，握距比肩略宽，从完全悬垂开始", "向上拉到下巴过杠，手肘往下压向肋骨", "有控制地降到手臂完全伸直，不要借力摆动"], harder: "3 秒慢速下放" },
  "chin-up": { name: "反手引体向上", cues: ["反握，掌心朝向自己，与肩同宽", "把胸口拉向单杠，手肘贴近身体前方", "每次都降到完全悬垂"], harder: "顶端停 2 秒" },
  "dead-hang": { name: "悬挂", cues: ["与肩同宽握住单杠，双脚离地", "肩膀稍微往下沉，不要耸到耳朵", "平稳呼吸，坚持住"], harder: "穿负重背心悬挂" },
  "cable-curl": { name: "龙门架弯举", cues: ["面向低位龙门架，手肘贴紧身体两侧", "把把手弯举到肩前", "完全放下，不要摆动身体"] },
  "triceps-pushdown": { name: "绳索下压", cues: ["面向高位龙门架，手肘贴在身体两侧", "向下压到手臂伸直", "前臂回到水平，手肘保持不动"] },
  plank: { name: "平板支撑", cues: ["手肘在肩膀正下方，身体一条直线", "夹紧臀部，收紧腹部", "不要塌腰，也不要撅臀"], harder: "穿负重背心做平板支撑" },
  "goblet-squat": { name: "高脚杯深蹲", cues: ["双手竖着把一个哑铃抱在胸前", "在两脚之间坐下去，挺胸", "用脚推地站起来"], harder: "底部停 2 秒" },
  "db-rdl": { name: "哑铃罗马尼亚硬拉", cues: ["哑铃在大腿前，膝盖微屈", "背部平直，臀部向后推到大腿后侧有拉伸感", "髋部向前顶，站直"], harder: "单腿罗马尼亚硬拉" },
  "lateral-raise": { name: "哑铃侧平举", cues: ["哑铃在身体两侧，手肘微弯", "向两侧抬到与肩同高", "慢慢放下，不要耸肩"] },
  "vest-walking-lunge": { name: "负重背心行走弓步", cues: ["向前迈一大步，上身挺直", "后膝盖往地面落", "用前脚发力迈出下一步"] },
  "knee-push-up": { name: "跪姿俯卧撑", cues: ["膝盖着地，双手略宽于肩", "从膝盖到头保持一条直线", "胸口下降到离地约一拳，再推起"], harder: "标准俯卧撑" },
  "incline-push-up": { name: "上斜俯卧撑", cues: ["双手撑在稳固的凳子或箱子上，身体一条直线", "胸口降到边缘，手肘和身体约成 45°", "支撑面越低越难"], harder: "换一个更低的支撑面" },
  "wide-push-up": { name: "宽距俯卧撑", cues: ["双手距离约为肩宽的一倍半", "垂直下降，手肘朝外后方", "胸口离地约一拳时停住"] },
  "diamond-push-up": { name: "钻石俯卧撑", cues: ["拇指和食指在胸口下方相碰，围成菱形", "下降时手肘贴近肋骨", "身体保持一条直线，推到手臂伸直"] },
  "decline-push-up": { name: "下斜俯卧撑", cues: ["双脚放在凳子或箱子上，双手在肩膀正下方撑地", "夹紧臀部，不要塌腰", "下降到头快碰到地面"] },
  "pike-push-up": { name: "屈体俯卧撑", cues: ["臀部抬高，身体成倒 V 字", "头顶朝双手前方一点的位置下降", "手肘向膝盖方向收，不要向两侧打开"], harder: "双脚放到箱子上" },
  "deficit-push-up": { name: "哑铃深度俯卧撑", cues: ["握住地上的两只哑铃当把手", "胸口降到低于双手的位置", "推起时不要塌腰"] },
  "archer-push-up": { name: "弓箭手俯卧撑", cues: ["双手撑得很宽，手指稍微朝外", "身体移向一侧手下降，另一侧手臂保持伸直", "推回中间，再换另一侧"], harder: "每侧底部停 2 秒" },
  "band-push-up": { name: "弹力带俯卧撑", cues: ["弹力带绕过上背，两端分别压在双手下", "像普通俯卧撑一样做，越到顶端阻力越大", "每次都要推到手臂完全伸直"] },
  "renegade-row": { name: "叛逆者划船", cues: ["双手撑在两只哑铃上做高位平板，双脚分开保持平衡", "把一只哑铃划到髋部，髋部不要转动", "轻轻放下，再换另一侧"] },
  "machine-row": { name: "器械胸托划船", cues: ["胸口贴紧胸垫，双脚踩稳，手臂伸直握住把手", "手肘向后拉向肋骨两侧，夹紧肩胛骨", "胸口始终贴住胸垫，不要向后猛拉"] },
  "chest-supported-row": { name: "胸托哑铃划船", cues: ["胸口朝下趴在小角度上斜的训练凳上，哑铃自然下垂", "手肘向后拉向髋部，夹紧肩胛骨", "胸口贴住凳面，不要抬起身体借力"], harder: "顶端停 2 秒" },
  "single-arm-cable-row": { name: "单臂龙门架划船", cues: ["面向与胸同高的龙门架，前后脚站，单臂向前伸直", "手肘向后拉过肋骨，肩胛骨跟着后收", "髋部和胸口保持朝前，不要扭身借力"] },
  "close-grip-pulldown": { name: "窄握高位下拉", cues: ["在高位龙门架下坐直，窄握把手，掌心相对", "手肘向身体两侧下压，把把手拉到上胸", "身体只微微后仰，不要摆动，慢慢放回"] },
  "db-pullover": { name: "哑铃仰卧上拉", cues: ["仰卧在训练凳上，双手托住一只哑铃举在胸口上方", "手肘微弯，把哑铃向头后放下，直到感觉到拉伸", "肋骨收紧，不要靠拱腰放得更低"] },
  "db-bench-press": { name: "哑铃卧推", cues: ["仰卧，双脚踩稳，肩胛骨收紧贴住凳面", "把哑铃推到肩膀正上方，直到手臂伸直", "下放到胸口高度，手肘和身体约成 45°，不要外张"], harder: "3 秒慢速下放" },
  "incline-db-press": { name: "上斜哑铃卧推", cues: ["训练凳调到约 30°，哑铃放在上胸两侧", "垂直推到肩膀上方，手腕在手肘正上方", "慢慢下放，不要拱腰把角度变平"], harder: "底部停 2 秒" },
  "seated-db-press": { name: "坐姿哑铃推举", cues: ["背靠竖直的靠背坐好，哑铃举在肩膀高度", "向上推到手臂伸直，哑铃不要相撞", "肋骨收紧，不要拱腰离开靠背"] },
  "cable-fly": { name: "龙门架夹胸", cues: ["龙门架调到胸口高度，前后脚站；只有一个滑轮就单臂做", "手肘微弯，像环抱一样把双手合到胸前", "打开到胸口有拉伸感即可，双手不要落到身后"] },
  "cable-triceps-extension": { name: "绳索过顶臂屈伸", cues: ["背对龙门架，双手放在脑后，手肘朝前", "只动前臂，把手臂向前上方伸直", "肋骨收紧，不要拱腰，手肘不要向外张开"] },
  "db-curl": { name: "哑铃弯举", cues: ["站直，哑铃在身体两侧，掌心朝前", "手肘贴在肋骨旁，把哑铃弯举向肩膀", "完全放下，不要靠摆胯借力"], harder: "3 秒慢速下放" },
  "hammer-curl": { name: "锤式弯举", cues: ["站直，哑铃在身体两侧，掌心朝向大腿", "拇指朝上弯举，手肘贴在身体两侧", "完全放下，身体不要后仰"] },
  "bulgarian-split-squat": { name: "保加利亚分腿蹲", cues: ["后脚脚背搭在训练凳上，前脚向前站远一些", "后膝盖向地面下落，上身略微前倾", "用整个前脚掌发力站起，不要用后脚蹬"], harder: "底部停 2 秒" },
  "db-hip-thrust": { name: "哑铃臀推", cues: ["上背靠在训练凳边缘，双脚踩实，双手扶住髋部上的哑铃", "向上顶髋，直到身体放平、小腿垂直地面", "收下巴、收肋骨，顶端不要拱下背部"], harder: "单腿臀推" },
  "pallof-press": { name: "帕洛夫推", cues: ["侧对与胸同高的龙门架站好，双手把把手握在胸前", "向正前方推直，停一秒，再收回", "对抗拉力不要转身，髋部和肩膀始终朝前"] },
  "cable-crunch": { name: "跪姿绳索卷腹", cues: ["面向高位龙门架跪好，双手把绳索固定在头两侧", "让肋骨向髋部卷，背部弓起", "髋部保持不动，不要向后坐，也不要用手臂拉"] },
  "barbell-bench-press": { name: "杠铃卧推", cues: ["把深蹲架的保护杠调到略低于胸口，或请人保护", "肩胛骨收紧贴住凳面，双脚踩稳，手腕在手肘正上方", "下放到下胸，手肘约张开 45°，再推回肩膀上方"], harder: "胸口停 1 秒" },
  "barbell-squat": { name: "杠铃颈后深蹲", cues: ["保护杠调到略低于最低点；杠铃放在上背部，不要压在脖子上", "收紧腹部，臀部向两脚之间坐下去，膝盖对准脚尖", "整个脚掌发力站起，胸和臀一起上升"], harder: "底部停 2 秒" },
  "barbell-deadlift": { name: "杠铃硬拉", cues: ["杠铃在脚掌中部正上方，臀部后移，双手握在腿外侧", "杠铃离地前先把背挺平、收紧核心", "双脚蹬地，杠铃贴近双腿；站直即可，不要后仰"], harder: "3 秒慢速下放" },
  "barbell-row": { name: "俯身杠铃划船", cues: ["膝盖微弯，臀部后移，背部挺平，上身明显前倾", "手肘向后拉，把杠铃拉向下肋", "身体保持不动，不要猛地抬身借力"], harder: "顶端停 2 秒" },
  "barbell-ohp": { name: "杠铃推举", cues: ["杠铃放在上胸，握距略宽于肩，手肘稍微在前", "夹紧臀部，垂直向上推，头向后让开杠铃", "推到肩膀正上方结束，不要拱下背部"], harder: "3 秒慢速下放" },
  "leg-press": { name: "腿举", cues: ["背部和臀部贴紧靠垫，双脚在踏板上约与肩同宽", "下放到膝盖约 90°，臀部不要离开靠垫", "整个脚掌发力蹬出，膝盖快伸直时停住，不要锁死"], harder: "3 秒慢速下放" },
  "leg-extension": { name: "腿屈伸", cues: ["膝盖对准器械转轴，脚踝垫放在脚背上方", "平稳伸直双腿，顶端夹紧股四头肌", "慢慢放下，不要踢着借力，臀部不要抬起"], harder: "顶端停 2 秒" },
  "leg-curl": { name: "坐姿腿弯举", cues: ["膝盖对准转轴，大腿垫压紧，脚踝垫放在小腿后侧", "脚跟向下向后勾，做到舒适的最大幅度", "慢慢放回，臀部和背部始终贴住座椅"], harder: "3 秒慢速下放" },
  "leg-press-calf-raise": { name: "腿举机提踵", cues: ["前脚掌踩在踏板下沿，保险挡块保持扣上", "膝盖接近伸直但不锁死，用脚尖把踏板蹬出去", "让脚跟缓慢回落，直到小腿有拉伸感，不要弹震"], harder: "底部停 2 秒" },
};

const DEFAULTS = [...starterExercises(), ...catalogExercises()];
const DEFAULT_EX_NAMES = new Map(DEFAULTS.map((e) => [e.id, e.name]));
const DEFAULT_CUES = new Map(DEFAULTS.map((e) => [e.id, (e.cues ?? []).join("|")]));

/** Names a built-in exercise used to have. Stored data is not rewritten, so these still count as "unchanged". */
const OLD_DEFAULT_NAMES: Record<string, string[]> = { "vest-push-up": ["Vest push-up"] };
/** Names compare without caring about letter case or stray spaces. */
const norm = (s: string) => s.trim().replace(/\s+/g, " ").toLowerCase();
const isDefaultName = (id: string, name: string) => {
  const n = norm(name);
  return norm(DEFAULT_EX_NAMES.get(id) ?? "\0") === n || (OLD_DEFAULT_NAMES[id] ?? []).some((o) => norm(o) === n);
};

/** The exercise's name in the current language, unless the person renamed it. */
export function exName(ex: Exercise): string {
  if (!isDefaultName(ex.id, ex.name)) return ex.name;
  return lang === "zh" ? EX_ZH[ex.id]?.name ?? DEFAULT_EX_NAMES.get(ex.id)! : DEFAULT_EX_NAMES.get(ex.id)!;
}
/** The name to store after editing: the stored (English) name if the person left the shown name alone, otherwise what they typed. */
export function exNameToSave(ex: Exercise, typed: string): string {
  const name = typed.trim();
  return norm(name) === norm(exName(ex)) || isDefaultName(ex.id, name) ? ex.name : name;
}
export function exCues(ex: Exercise): string[] {
  if (lang === "zh" && EX_ZH[ex.id] && DEFAULT_CUES.get(ex.id) === (ex.cues ?? []).join("|")) return EX_ZH[ex.id]!.cues;
  return ex.cues ?? [];
}
export function exHarder(ex: Exercise): string | undefined {
  if (lang === "zh" && EX_ZH[ex.id]?.harder) return EX_ZH[ex.id]!.harder;
  return ex.harder?.toLowerCase();
}

const MUSCLE_ZH: Record<Muscle, string> = {
  chest: "胸部", "front-delts": "三角肌前束", "side-delts": "三角肌中束", "rear-delts": "三角肌后束", biceps: "肱二头肌",
  triceps: "肱三头肌", forearms: "前臂与握力", traps: "斜方肌", "upper-back": "上背部", lats: "背阔肌", "lower-back": "下背部",
  abs: "腹肌", obliques: "腹斜肌", glutes: "臀部", quads: "股四头肌", hamstrings: "腘绳肌", adductors: "大腿内侧", calves: "小腿",
};
export const muscleName = (m: Muscle) => (lang === "zh" ? MUSCLE_ZH[m] : MUSCLES[m]);

const BAND_ZH: Record<string, string> = { Red: "红色", Black: "黑色", Purple: "紫色", Green: "绿色" };
export const bandName = (name: string) => (lang === "zh" ? BAND_ZH[name] ?? name : name);

/** A ladder label from the engine ("No vest", "+12 lb", "Red", "50 lb") in the current language. */
export function loadLabel(label: string): string {
  if (lang !== "zh") return label;
  if (label === "No vest") return "不穿背心";
  if (label === "Bodyweight") return "自重";
  if (BAND_ZH[label]) return BAND_ZH[label]!;
  return label.replace(/ lb$/, " 磅");
}

const KIND_ZH: Record<LoadKind, string> = { cable: "龙门架", dumbbell: "哑铃", band: "弹力带", vest: "负重背心", bodyweight: "自重", barbell: "杠铃", machine: "固定器械" };
export const kindName = (k: LoadKind) => (lang === "zh" ? KIND_ZH[k] : k);

const GEAR_ZH: Record<Gear, string> = { cable: "龙门架", row: "划船机", bench: "训练凳", dumbbell: "哑铃", band: "弹力带", vest: "负重背心", bar: "单杠", barbell: "杠铃", rack: "深蹲架", legpress: "腿举机", legext: "腿屈伸机", legcurl: "腿弯举机" };
export const gearName = (g: Gear) => (lang === "zh" ? GEAR_ZH[g] : GEAR[g]);

// ---- stretches ----

const STRETCH_ZH: Record<string, { name: string; cues: string[] }> = {
  "neck-side-tilt": { name: "颈部侧面拉伸", cues: ["坐直或站直，肩膀放松下沉", "耳朵向肩膀靠，同侧手轻放在头上", "另一只手向地面伸，可以拉得更深"] },
  "chin-to-chest": { name: "低头颈后拉伸", cues: ["坐直，下巴自然向胸口落", "双手在脑后交扣，靠手臂的重量轻轻带动", "不要用力拉，让头自然垂下"] },
  "look-down-neck": { name: "看向腋下颈部拉伸", cues: ["把头转向一侧腋窝，眼睛向下看", "同侧手放在后脑，轻轻下拉", "另一侧肩膀保持下沉"] },
  "cross-body-shoulder": { name: "胸前抱臂肩部拉伸", cues: ["一只手臂伸直横过胸前", "另一只前臂勾住手肘上方，把它拉近", "肩膀下沉，远离耳朵"] },
  "sleeper": { name: "睡姿肩后侧拉伸", cues: ["侧卧，下方手臂在身前与肩同高，屈肘成直角", "用上方的手轻轻把下方前臂压向地面", "肩后侧有拉伸感就停，不要到疼痛"] },
  "thread-the-needle": { name: "穿针式", cues: ["双手双膝着地跪好", "一只手掌心朝上从身体下方穿过，让肩膀和脸颊贴地", "呼气，每次呼吸再下沉一点"] },
  "hand-clasp": { name: "背后扣手拉伸", cues: ["双手在背后交扣", "伸直手臂，向后抬离背部", "挺胸，肩膀下沉"] },
  "doorway-chest": { name: "门框胸部拉伸", cues: ["前臂靠在门框上，手肘与肩同高", "同侧脚向前迈一步，直到胸部有拉伸感", "肩膀下沉，肋骨收住"] },
  "lying-chest-opener": { name: "仰卧开胸", cues: ["仰卧，让卷起的毛巾或泡沫轴沿脊柱垫在背下", "手臂向两侧自然打开，掌心朝上", "放松，让重力帮你打开胸部"] },
  "childs-pose": { name: "婴儿式", cues: ["跪坐在脚跟上，双臂贴地向前伸", "让胸口向地面下沉", "慢慢呼吸，把气吸到后背"] },
  "side-reach-childs-pose": { name: "侧伸婴儿式", cues: ["从婴儿式开始，双手一起向一侧移动", "感受另一侧后背的拉伸", "臀部保持坐向脚跟"] },
  "knees-to-chest": { name: "仰卧抱膝", cues: ["仰卧，双手把两膝抱向胸口", "让下背部放松贴向地面", "需要的话可以左右轻轻摇晃"] },
  "lying-twist": { name: "仰卧扭转", cues: ["仰卧，双臂向两侧打开", "屈膝，让两膝一起倒向一侧", "双肩保持贴地"] },
  "cobra": { name: "眼镜蛇式", cues: ["俯卧，双手放在肩膀下方", "轻轻撑起上身，髋部保持贴地", "撑到下背部觉得轻松的高度即可"] },
  "standing-side-bend": { name: "站姿体侧屈", cues: ["站直，一只手臂向头顶伸", "身体向另一侧弯，像绕过一个大球", "双脚踩稳，髋部不动"] },
  "figure-four": { name: "仰卧 4 字拉伸", cues: ["仰卧，一侧脚踝搭在另一侧膝盖上", "把下面那条腿的大腿拉向胸口", "头和肩膀放松贴地"] },
  "pigeon": { name: "鸽子式", cues: ["从双手双膝着地开始，一侧膝盖向前放到手腕后方，小腿斜着放", "另一条腿向后伸直", "用手撑住上身，想拉得更深就降到前臂"] },
  "butterfly": { name: "蝴蝶式", cues: ["坐下，脚掌相对，膝盖向两侧打开", "握住双脚，坐直", "从髋部向前倾，可以拉得更深"] },
  "standing-quad": { name: "站姿股四头肌拉伸", cues: ["单腿站立，需要时扶墙", "把另一只脚跟拉向臀部", "两膝并拢，骨盆向下收"] },
  "kneeling-hip-flexor": { name: "跪姿髋屈肌拉伸", cues: ["单膝跪地，另一只脚踩在身前", "夹紧跪地腿的臀部，把髋部向前移", "上身保持直立，不要塌腰"] },
  "couch-stretch": { name: "沙发拉伸", cues: ["跪下，后脚背靠在沙发或墙上", "另一只脚向前踩，挺起胸", "如果太强烈，上身可以向前倾"] },
  "standing-hamstring": { name: "站姿腘绳肌拉伸", cues: ["一只脚跟放在矮台阶上，腿伸直，脚尖朝上", "背部挺平，从髋部向前倾", "大腿后侧有拉伸感就停"] },
  "lying-hamstring": { name: "仰卧腘绳肌拉伸", cues: ["仰卧，用弹力带或毛巾套住一只脚", "把伸直的腿抬起，直到有拉伸感", "另一条腿平放在地上"] },
  "seated-forward-fold": { name: "坐姿体前屈", cues: ["坐下，双腿向前伸直", "从髋部向前倾，手伸向小腿或脚尖", "背部保持舒展，不要靠弓背去够"] },
  "wall-calf": { name: "扶墙小腿拉伸", cues: ["双手扶墙，一只脚向后撤，脚跟踩地", "身体向前靠，后腿保持伸直", "后脚脚尖朝正前方"] },
  "bent-knee-calf": { name: "屈膝小腿拉伸", cues: ["双手扶墙，一只脚向后撤，脚跟踩地", "弯曲后腿膝盖，髋部下沉", "拉伸感在更低处，靠近脚踝"] },
  "step-calf": { name: "台阶小腿拉伸", cues: ["一只脚的前脚掌踩在台阶上", "让脚跟下沉到台阶以下", "扶住扶手或墙保持平衡"] },
  "overhead-triceps": { name: "过头肱三头肌拉伸", cues: ["一只手臂举过头顶，屈肘，手放到背后", "另一只手轻轻把手肘向后推", "抬头，肋骨收住"] },
  "biceps-wall": { name: "扶墙肱二头肌拉伸", cues: ["手掌贴在身后的墙上，与肩同高，手臂伸直", "身体慢慢向远离墙的方向转", "手臂前侧有拉伸感就停"] },
  "wrist-flexor": { name: "手腕屈肌拉伸", cues: ["一只手臂向前伸直，掌心朝上", "另一只手轻轻把手指向下、向后拉", "手肘保持伸直"] },
  "wrist-extensor": { name: "手腕伸肌拉伸", cues: ["一只手臂向前伸直，掌心朝下", "另一只手轻轻把手背向下压", "手肘保持伸直"] },
};
const AREA_ZH: Record<string, string> = {
  "neck": "颈部",
  "shoulders": "肩部",
  "chest": "胸部",
  "upper-back": "上背部",
  "lower-back": "下背部与核心",
  "hips": "髋部与臀部",
  "quads": "股四头肌与髋屈肌",
  "hamstrings": "腘绳肌",
  "calves": "小腿",
  "arms": "手臂与手腕",
  "full-body": "全身",
};
export const stretchName = (s: Pick<Stretch, "id" | "name">) => (lang === "zh" ? STRETCH_ZH[s.id]?.name ?? s.name : s.name);
export const stretchCues = (s: Pick<Stretch, "id" | "cues">) => (lang === "zh" ? STRETCH_ZH[s.id]?.cues ?? s.cues : s.cues);
export const areaName = (a: Pick<StretchArea, "id" | "name">) => (lang === "zh" ? AREA_ZH[a.id] ?? a.name : a.name);

// ---- warm-ups, routines, presets ----

const WARMUP_ZH: Record<string, string> = {
  "Band pull-aparts × 15": "弹力带拉开 × 15", "Band shoulder dislocates × 10": "弹力带肩部绕环 × 10", "Cat-cow × 8": "猫牛式 × 8",
  "Light face pulls × 12": "轻重量面拉 × 12", "Bodyweight squats × 10": "自重深蹲 × 10", "Hip hinges × 10": "髋铰链 × 10",
  "Walking lunges × 8 each leg": "行走弓步 × 每侧 8", "Band glute bridges × 12": "弹力带臀桥 × 12", "Arm circles × 10 each way": "手臂绕环 × 每个方向 10",
  "Scap push-ups × 10": "肩胛俯卧撑 × 10", "Light band presses × 12": "轻弹力带推胸 × 12",
  "Light band curls × 15": "轻弹力带弯举 × 15", "Light band pushdowns × 15": "轻弹力带下压 × 15",
};
export const warmupText = (s: string) => (lang === "zh" ? WARMUP_ZH[s] ?? s : s);

const ROUTINE_ZH: Record<string, string> = {
  "A · Back & Pull": "A · 背部与拉", "B · Functional Lower & Core": "B · 功能性下肢与核心", "C · Push + Back Accessory": "C · 推 + 背部辅助",
};
const PRESET_ZH: Record<string, { name: string; about: string }> = {
  "full-body": { name: "全身", about: "一个推、一个拉、一个腿部动作加核心。单独练每周 2–3 次就很好" },
  upper: { name: "上肢", about: "背、胸和肩，最后手臂组成超级组" },
  lower: { name: "下肢", about: "用背心和哑铃做深蹲、髋铰链和单腿训练" },
  push: { name: "推", about: "胸、肩和肱三头肌" },
  pull: { name: "拉", about: "背部和肱二头肌，先做大重量划船" },
  arms: { name: "手臂", about: "二头和三头成对练，最后练握力" },
  "quick-arms": { name: "快速手臂", about: "两组超级组，约 15 分钟。可以接在其他训练后，也可以单独练" },
  "arms-shoulders": { name: "手臂与肩", about: "先做肩推和侧平举，再成对练二头和三头" },
  "core-carry": { name: "核心与负重行走", about: "短时间训练：旋转、稳定、握力" },
};
const DEFAULT_ROUTINE_NAMES = new Map(starterRoutines().map((r) => [r.id, r.name]));

/** A routine's name in the current language, unless the person renamed it. */
export function routineName(r: Pick<Routine, "id" | "name">): string {
  if (lang !== "zh") return r.name;
  if (norm(DEFAULT_ROUTINE_NAMES.get(r.id) ?? "\0") === norm(r.name)) return ROUTINE_ZH[DEFAULT_ROUTINE_NAMES.get(r.id)!] ?? r.name;
  for (const p of PRESETS) {
    const m = r.name.match(new RegExp(`^${p.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}( \\d+)?$`));
    if (m) return `${PRESET_ZH[p.id]!.name}${m[1] ?? ""}`;
  }
  return r.name;
}
export const presetText = (id: string, en: { name: string; about: string }) => (lang === "zh" ? PRESET_ZH[id] ?? en : en);

const EX_BY_NAME = new Map(
  [...DEFAULT_EX_NAMES].filter(([id]) => EX_ZH[id]).flatMap(([id, n]) => [n, ...(OLD_DEFAULT_NAMES[id] ?? [])].map((x) => [norm(x), EX_ZH[id]!.name] as const)),
);
const OLD_TO_CURRENT = new Map(Object.entries(OLD_DEFAULT_NAMES).flatMap(([id, olds]) => olds.map((o) => [norm(o), DEFAULT_EX_NAMES.get(id)!] as const)));
const ROUTINE_ZH_NORM = new Map(Object.entries(ROUTINE_ZH).map(([k, v]) => [norm(k), v] as const));
const BUILTIN_EN = new Map([...DEFAULT_EX_NAMES.values(), ...Object.keys(ROUTINE_ZH)].map((n) => [norm(n), n] as const));
/** Any stored name (exercise, routine or preset) in the current language, when it is one of the built-in names. */
export function nameText(name: string): string {
  const n = norm(name);
  if (lang !== "zh") return OLD_TO_CURRENT.get(n) ?? BUILTIN_EN.get(n) ?? name;
  if (EX_BY_NAME.has(n)) return EX_BY_NAME.get(n)!;
  if (ROUTINE_ZH_NORM.has(n)) return ROUTINE_ZH_NORM.get(n)!;
  if (name === "Deleted routine") return "已删除的训练计划";
  for (const p of PRESETS) {
    const m = name.match(new RegExp(`^${p.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}( \\d+)?$`));
    if (m) return `${PRESET_ZH[p.id]!.name}${m[1] ?? ""}`;
  }
  return name;
}

/** The "top of your equipment" hint, built here so it can be translated. */
export function topHint(ex: Exercise): string {
  const more = t(ex.measure === "time" ? "add 5 s per set" : "add a rep per set");
  const harder = exHarder(ex);
  return harder ? t("Top of your equipment: {more}, or try {harder}", { more, harder }) : t("Top of your equipment: {more}, or add a 4th set", { more });
}

const WARMUP_EN = new Map(Object.entries(WARMUP_ZH).map(([en, zh]) => [zh, en]));
/** Warm-up text as stored: built-in items go back to their English key so their animation still matches. */
export const warmupStored = (s: string) => WARMUP_EN.get(s.trim()) ?? s;
