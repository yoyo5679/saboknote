// 사복노트 서식 리모컨 — 켜 둔 한글(한컴오피스) 옆에 떠서, 누르면 고른 문단의 모양을 바꾼다.
// 설치가 필요 없는 실행 파일 하나. 인터넷에 연결하지 않고, 문서 내용을 저장하거나 보내지 않는다.
// 만들기: mcs -target:winexe -out:sabok-remote.exe -r:System.Windows.Forms -r:System.Drawing Remote.cs
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Runtime.InteropServices.ComTypes;
using System.Text;
using System.Text.RegularExpressions;
using System.Windows.Forms;

[assembly: AssemblyTitle("사복노트 서식 리모컨")]
[assembly: AssemblyProduct("사복노트 서식 리모컨")]
[assembly: AssemblyVersion("1.0.0.0")]

namespace Sabok
{
    // ---------------------------------------------------------------- 규칙 (한글 없이도 시험할 수 있게 따로 둔다)
    public class Mark { public string Kind; public string Raw; public int Number; }

    public static class Rules
    {
        const string GA = "가나다라마바사아자차카타파하";
        public static readonly string[] Letter = { "1.", "가.", "1)", "가)" };
        public static readonly string[] Report = { "□", "○", "-", "·" };
        static readonly string[,] Pats = {
            { "n.", @"^\s*(\d{1,2})\.\s*(?=[^\d\s])" }, { "g.", @"^\s*([가나다라마바사아자차카타파하])\.\s+" },
            { "n)", @"^\s*(\d{1,2})\)\s*" }, { "g)", @"^\s*([가나다라마바사아자차카타파하])\)\s*" },
            { "(", @"^\s*\((\d{1,2}|[가나다라마바사아자차카타파하])\)\s*" }, { "c", @"^\s*([①-⑳])\s*" },
            { "box", @"^\s*([□■◻◼▢]\s*|ㅁ\s+)" }, { "cir", @"^\s*([○●◦◯]\s*|[ㅇo]\s+)" },
            { "note", @"^\s*(※)\s*" }, { "dot", @"^\s*([·∙▪•])\s*" }, { "dash", @"^\s*([-–—*])\s+" } };

        public static Mark Read(string text)
        {
            for (int i = 0; i < Pats.GetLength(0); i++)
            {
                Match m = Regex.Match(text ?? "", Pats[i, 1]);
                if (!m.Success) continue;
                string v = m.Groups[1].Value.Trim(); int n = 0, g = v.Length == 1 ? GA.IndexOf(v[0]) : -1;
                if (!int.TryParse(v, out n) && g >= 0) n = g + 1;
                return new Mark { Kind = Pats[i, 0], Raw = m.Value, Number = n };
            }
            return null;
        }
        public static string KindOf(string mark)
        {
            switch (mark) { case "1.": return "n."; case "가.": return "g."; case "1)": return "n)"; case "가)": return "g)"; case "□": return "box"; case "○": return "cir"; case "-": return "dash"; default: return "dot"; }
        }
        public static string Prefix(string[] set, int level, int n)
        {
            bool letter = set == Letter; string m = set[level - 1];
            if (m[0] == '1') m = n + m.Substring(1); else if (m[0] == '가') m = GA[(n - 1) % 14] + m.Substring(1);
            return new string(' ', (letter ? 2 : 1) * (level - 1)) + m + " ";
        }
        // 바로 위 문단들을 거슬러 올라가 이어질 번호를 찾는다. above[0]이 바로 위 문단
        public static int Next(string[] set, int level, IEnumerable<string> above)
        {
            foreach (string t in above)
            {
                Mark m = Read(t); if (m == null) continue;
                for (int k = 1; k <= level; k++)
                    if (m.Kind == KindOf(set[k - 1])) return k == level ? m.Number + 1 : 1;
            }
            return 1;
        }
        // 고른 문단들의 단계를 한꺼번에 짐작한다: 처음 보는 기호는 한 단계 안쪽, 나왔던 기호면 그 단계로. 0 = 그대로 둠
        public static int[] Levels(IList<string> texts)
        {
            var stack = new List<string>(); var r = new int[texts.Count];
            for (int i = 0; i < texts.Count; i++)
            {
                if (Regex.IsMatch(texts[i], @"^\s*붙\s*임")) break;          // 붙임 아래 번호는 손대지 않는다
                Mark m = Read(texts[i]); if (m == null || m.Kind == "note") continue;
                string key = m.Kind;
                if (key == "dash" || key == "cir" || key == "dot") key += texts[i].Length - texts[i].TrimStart().Length;
                int at = stack.IndexOf(key);
                if (at >= 0) stack.RemoveRange(at + 1, stack.Count - at - 1); else stack.Add(key);
                r[i] = Math.Min(4, stack.Count);
            }
            return r;
        }
        public static string Today(DateTime d) { return d.Year + ". " + d.Month + ". " + d.Day + ".(" + "일월화수목금토"[(int)d.DayOfWeek] + ")"; }
    }

    // ---------------------------------------------------------------- 문서
    public interface IDoc
    {
        bool Selection(out int first, out int last);                  // 고른 문단 범위 (고른 게 없으면 커서가 있는 문단)
        string Text(int para);                                        // 문단 글자. 없는 문단이면 null
        bool SwapHead(int para, string oldHead, string newHead);      // 문단 맨 앞 기호만 바꾸고 내어쓰기를 맞춘다
        void Title(int para);
        void Append(int para, string text);                           // 문단 끝에 덧붙인다
        void TypeHere(string text);
        void Undo();
        void Done(int first, int last);
    }

    public static class Work
    {
        static IEnumerable<string> Above(IDoc d, int para) { for (int i = para - 1; i >= 0 && i >= para - 80; i--) { string t = d.Text(i); if (t == null) yield break; yield return t; } }

        public static string Item(IDoc d, string[] set, int level)
        {
            int a, b; if (!d.Selection(out a, out b)) return "문단을 고르지 못했어요.";
            int n = Rules.Next(set, level, Above(d, a)), done = 0, skip = 0;
            for (int i = a; i <= b; i++)
            {
                string t = d.Text(i); if (string.IsNullOrWhiteSpace(t)) { if (a == b) return "글이 있는 줄에 커서를 두세요."; continue; }
                if (d.SwapHead(i, Head(t), Rules.Prefix(set, level, n))) { n++; done++; } else skip++;
            }
            d.Done(a, b); return Report(done, skip);
        }
        public static string Plain(IDoc d)
        {
            int a, b; if (!d.Selection(out a, out b)) return "문단을 고르지 못했어요."; int done = 0, skip = 0;
            for (int i = a; i <= b; i++) { string t = d.Text(i); if (string.IsNullOrWhiteSpace(t) || Head(t) == "") continue; if (d.SwapHead(i, Head(t), "")) done++; else skip++; }
            d.Done(a, b); return done + skip == 0 ? "뺄 기호가 없어요." : Report(done, skip);
        }
        public static string Tidy(IDoc d, string[] set)
        {
            int a, b; if (!d.Selection(out a, out b)) return "문단을 고르지 못했어요.";
            if (a == b) return "정리할 곳을 먼저 드래그해서 골라 주세요.";
            var texts = new List<string>(); for (int i = a; i <= b; i++) texts.Add(d.Text(i) ?? "");
            int[] lv = Rules.Levels(texts); var n = new int[5]; int done = 0, skip = 0;
            for (int i = 0; i < lv.Length; i++)
            {
                if (lv[i] == 0) continue;
                n[lv[i]]++; for (int k = lv[i] + 1; k < 5; k++) n[k] = 0;
                if (d.SwapHead(a + i, Head(texts[i]), Rules.Prefix(set, lv[i], n[lv[i]]))) done++; else skip++;
            }
            d.Done(a, b); return done + skip == 0 ? "기호(-, 1., □ 등)가 붙은 줄이 없어요." : Report(done, skip);
        }
        public static string Title(IDoc d) { int a, b; if (!d.Selection(out a, out b)) return "문단을 고르지 못했어요."; for (int i = a; i <= b; i++) d.Title(i); d.Done(a, b); return "제목으로 바꿨어요."; }
        public static string End(IDoc d)
        {
            int a, b; if (!d.Selection(out a, out b)) return "문단을 고르지 못했어요."; string t = d.Text(b) ?? "";
            if (Regex.IsMatch(t, @"끝\s*\.\s*$")) return "이미 '끝.'이 있어요.";
            d.Append(b, "  끝."); return "'끝.'을 붙였어요.";
        }
        static string Head(string t) { Mark m = Rules.Read(t); return m == null ? t.Substring(0, t.Length - t.TrimStart(' ', '\u3000').Length) : m.Raw; }
        static string Report(int done, int skip) { return done + "줄 바꿨어요." + (skip > 0 ? " " + skip + "줄은 표나 그림이 있어 그대로 뒀어요." : ""); }
    }

    // ---------------------------------------------------------------- 켜 둔 한글에 연결
    public class HwpDoc : IDoc
    {
        [DllImport("ole32.dll")] static extern int GetRunningObjectTable(int r, out IRunningObjectTable t);
        [DllImport("ole32.dll")] static extern int CreateBindCtx(int r, out IBindCtx c);
        readonly dynamic h; int list;

        HwpDoc(object o) { h = o; }

        public static HwpDoc Connect()
        {
            IRunningObjectTable rot; IBindCtx ctx; IEnumMoniker e;
            if (GetRunningObjectTable(0, out rot) != 0 || CreateBindCtx(0, out ctx) != 0) return null;
            rot.EnumRunning(out e); var one = new IMoniker[1]; HwpDoc found = null;
            while (e.Next(1, one, IntPtr.Zero) == 0)
            {
                string name; try { one[0].GetDisplayName(ctx, null, out name); } catch { continue; }
                if (name == null || !name.StartsWith("!HwpObject", StringComparison.OrdinalIgnoreCase)) continue;
                object o; if (rot.GetObject(one[0], out o) != 0 || o == null) continue;
                found = new HwpDoc(o);
                if (found.IsActive()) return found;                    // 한글이 여러 개면 맨 앞 창을 고른다
            }
            return found;
        }
        [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
        [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr w, out uint pid);
        bool IsActive()
        {
            try { uint a, b; GetWindowThreadProcessId(GetForegroundWindow(), out a); GetWindowThreadProcessId(new IntPtr(Convert.ToInt64(h.XHwpWindows.Active_XHwpWindow.WindowHandle)), out b); return a == b; }
            catch { return false; }
        }

        object[] Out(string method, int count)
        {
            var args = new object[count]; for (int i = 0; i < count; i++) args[i] = 0;
            var mod = new ParameterModifier(count); for (int i = 0; i < count; i++) mod[i] = true;
            object ok = ((object)h).GetType().InvokeMember(method, BindingFlags.InvokeMethod, null, (object)h, args, new[] { mod }, null, null);
            return ok is bool && !(bool)ok ? null : args;
        }
        void Run(string action) { h.HAction.Run(action); }
        void Go(int para) { h.SetPos(list, para, 0); Run("MoveParaBegin"); }
        string Picked() { string s = h.GetTextFile("UNICODE", "saveblock") as string; return (s ?? "").TrimEnd('\r', '\n'); }
        void Type(string text)
        {
            dynamic p = h.HParameterSet.HInsertText;
            h.HAction.GetDefault("InsertText", p.HSet); p.Text = text; h.HAction.Execute("InsertText", p.HSet);
        }

        public bool Selection(out int first, out int last)
        {
            first = last = 0; object[] s = null;
            try { s = Out("GetSelectedPos", 6); } catch { /* 고른 곳이 없으면 실패하는 버전이 있다 */ }
            if (s != null)
            {
                int l1 = Convert.ToInt32(s[0]), p1 = Convert.ToInt32(s[1]), l2 = Convert.ToInt32(s[3]), p2 = Convert.ToInt32(s[4]);
                if (l1 == l2 && p1 != p2)
                {
                    list = l1; first = Math.Min(p1, p2); last = Math.Max(p1, p2);
                    if (Convert.ToInt32(p1 < p2 ? s[5] : s[2]) == 0) last--;   // 다음 줄 맨 앞까지 끌어 고른 경우
                    Run("Cancel"); return true;
                }
                if (l1 != l2) return false;
            }
            Run("Cancel"); object[] c = Out("GetPos", 3); if (c == null) return false;
            list = Convert.ToInt32(c[0]); first = last = Convert.ToInt32(c[1]); return true;
        }
        public string Text(int para)
        {
            Go(para); object[] c = Out("GetPos", 3);
            if (c == null || Convert.ToInt32(c[0]) != list || Convert.ToInt32(c[1]) != para) return null;
            Run("MoveSelParaEnd"); string t = Picked(); Run("Cancel"); return t;
        }
        public bool SwapHead(int para, string oldHead, string newHead)
        {
            Go(para);
            if (oldHead.Length > 0)
            {
                for (int i = 0; i < oldHead.Length; i++) Run("MoveSelRight");
                // 고른 글자가 예상과 다르면(표·그림이 끼어 있으면) 지우지 않는다
                string got = Picked();
                if (got.Length == 0 && oldHead.Trim().Length == 0 ? false : got.TrimEnd() != oldHead.TrimEnd()) { Run("Cancel"); return false; }
                Run("Delete");
            }
            if (newHead.Length > 0) { Type(newHead); Run("ParagraphShapeIndentAtCaret"); }   // 둘째 줄이 글자 시작 자리에 맞게
            else
            {
                dynamic p = h.HParameterSet.HParaShape;                  // 기호를 뺐으면 내어쓰기도 없앤다
                h.HAction.GetDefault("ParagraphShape", p.HSet); p.Indentation = 0; h.HAction.Execute("ParagraphShape", p.HSet);
            }
            return true;
        }
        public void Title(int para)
        {
            Go(para); Run("MoveSelParaEnd");
            dynamic c = h.HParameterSet.HCharShape;
            h.HAction.GetDefault("CharShape", c.HSet); c.Height = h.PointToHwpUnit(16.0); c.Bold = 1; h.HAction.Execute("CharShape", c.HSet);
            Run("ParagraphShapeAlignCenter"); Run("Cancel");
        }
        public void Append(int para, string text) { h.SetPos(list, para, 0); Run("MoveParaEnd"); Type(text); }
        public void TypeHere(string text) { Type(text); }
        public void Undo() { Run("Undo"); }
        public void Done(int first, int last) { h.SetPos(list, last, 0); Run("MoveParaEnd"); }
    }

    // ---------------------------------------------------------------- 화면
    public class Remote : Form
    {
        static readonly Color Navy = Color.FromArgb(15, 45, 107), Blue = Color.FromArgb(37, 99, 235), Pale = Color.FromArgb(239, 246, 255), Ink = Color.FromArgb(30, 41, 59);
        public Func<IDoc> Open = delegate { return HwpDoc.Connect(); };
        readonly List<Button> marks = new List<Button>(); readonly Label status = new Label(); Button letter, report; string[] set = Rules.Letter;
        readonly ToolTip tip = new ToolTip();
        readonly float z;

        // 눌러도 한글 창의 커서와 고른 곳이 풀리지 않게 한다
        protected override CreateParams CreateParams { get { var p = base.CreateParams; p.ExStyle |= 0x08000000; return p; } }
        protected override bool ShowWithoutActivation { get { return true; } }

        public Remote()
        {
            using (Graphics g = CreateGraphics()) z = g.DpiX / 96f;
            Text = "서식 리모컨 · 사복노트"; TopMost = true; FormBorderStyle = FormBorderStyle.FixedSingle; MaximizeBox = false; ShowIcon = false;
            AutoScaleMode = AutoScaleMode.None; Font = new Font("맑은 고딕", 9.5f); BackColor = Color.White; ClientSize = new Size(S(248), S(486));
            StartPosition = FormStartPosition.Manual; Rectangle w = Screen.PrimaryScreen.WorkingArea; Location = new Point(w.Right - Width - S(16), w.Top + S(120));

            var head = new Label { Text = "한글에서 줄을 고르고 누르세요", BackColor = Navy, ForeColor = Color.White, TextAlign = ContentAlignment.MiddleCenter, Bounds = R(0, 0, 248, 34) };
            Controls.Add(head);
            letter = Add("공문", 12, 44, 109, 32, delegate { Pick(Rules.Letter); }, "1. → 가. → 1) → 가)");
            report = Add("보고서", 127, 44, 109, 32, delegate { Pick(Rules.Report); }, "□ → ○ → - → ·");
            Button tidy = Add("✨ 고른 곳 한 번에 정리", 12, 84, 224, 46, delegate { Do(delegate(IDoc d) { return Work.Tidy(d, set); }); }, "여러 줄을 드래그한 뒤 누르면 기호와 들여쓰기를 모두 맞춰요");
            tidy.BackColor = Blue; tidy.ForeColor = Color.White; tidy.Font = new Font(Font.FontFamily, 11f, FontStyle.Bold);
            for (int i = 0; i < 4; i++) { int lv = i + 1; Button b = Add("", 12 + i * 57, 138, 53, 50, delegate { Do(delegate(IDoc d) { return Work.Item(d, set, lv); }); }, (i + 1) + "단계 항목으로"); b.Font = new Font(Font.FontFamily, 14f, FontStyle.Bold); b.BackColor = Pale; marks.Add(b); }
            Add("제목", 12, 196, 109, 38, delegate { Do(Work.Title); }, "가운데, 굵게, 16pt");
            Add("기호 빼기", 127, 196, 109, 38, delegate { Do(Work.Plain); }, "맨 앞 기호와 빈칸을 지워요");
            Add("오늘 날짜", 12, 240, 109, 38, delegate { Do(delegate(IDoc d) { d.TypeHere(Rules.Today(DateTime.Now)); return "날짜를 넣었어요."; }); }, "2026. 12. 25.(금)처럼 커서 자리에 넣어요");
            Add("붙임", 127, 240, 109, 38, delegate { Do(delegate(IDoc d) { d.TypeHere("붙임  "); return "뒤에 'OOO 1부.'를 적으세요."; }); }, "커서 자리에 '붙임'을 넣어요");
            Add("끝.", 12, 284, 109, 38, delegate { Do(Work.End); }, "커서가 있는 문단 끝에 두 칸 띄우고 '끝.'");
            Add("↩ 되돌리기", 127, 284, 109, 38, delegate { Do(delegate(IDoc d) { d.Undo(); return "한 단계 되돌렸어요. 더 누르면 더 돌아가요."; }); }, "여러 줄을 바꿨으면 여러 번 누르세요");
            Add("📎 우리 양식으로 새 문서", 12, 332, 224, 40, delegate { NewFromForm(false); }, "양식 파일(hwp, hwpx)을 복사해서 열어요. 원본은 그대로예요");
            Button other = Add("다른 양식 고르기", 12, 376, 224, 32, delegate { NewFromForm(true); }, "기억해 둔 양식 대신 다른 파일을 골라요"); other.ForeColor = Blue;
            status.Bounds = R(12, 416, 224, 60); status.BackColor = Color.FromArgb(248, 250, 252); status.ForeColor = Ink; status.TextAlign = ContentAlignment.MiddleCenter; Controls.Add(status);
            Pick(Rules.Letter); Say("한글을 켜고 문서를 열어 두세요.");
        }
        int S(int v) { return (int)Math.Round(v * z); }
        Rectangle R(int x, int y, int w, int h) { return new Rectangle(S(x), S(y), S(w), S(h)); }
        Button Add(string text, int x, int y, int w, int h, EventHandler click, string hint)
        {
            var b = new Button { Text = text, Bounds = R(x, y, w, h), FlatStyle = FlatStyle.Flat, BackColor = Color.White, ForeColor = Ink, TabStop = false, UseVisualStyleBackColor = false, Cursor = Cursors.Hand };
            b.FlatAppearance.BorderColor = Color.FromArgb(203, 213, 225); b.Click += click; tip.SetToolTip(b, hint); Controls.Add(b); return b;
        }
        void Pick(string[] s)
        {
            set = s; for (int i = 0; i < 4; i++) marks[i].Text = s[i];
            foreach (Button b in new[] { letter, report }) { bool on = (b == letter) == (s == Rules.Letter); b.BackColor = on ? Navy : Color.White; b.ForeColor = on ? Color.White : Ink; }
        }
        void Say(string s) { status.Text = s; }
        void Do(Func<IDoc, string> job)
        {
            Cursor = Cursors.WaitCursor;
            try { IDoc d = Open(); Say(d == null ? "켜진 한글을 못 찾았어요. 한글에서 문서를 열고 다시 눌러 주세요." : job(d)); }
            catch (Exception e) { Say("한글이 대답하지 않아요. 한글에 열린 창(대화 상자)을 닫고 다시 눌러 주세요."); Log(e); }
            Cursor = Cursors.Default;
        }

        static string Home { get { return Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "SabokRemote"); } }
        // 오류 이름만 남긴다. 문서 내용은 적지 않는다
        static void Log(Exception e) { try { Directory.CreateDirectory(Home); File.WriteAllText(Path.Combine(Home, "error.txt"), DateTime.Now + "\r\n" + e, Encoding.UTF8); } catch { } }

        void NewFromForm(bool change)
        {
            string save = Path.Combine(Home, "form.txt"), form = null;
            try { if (!change && File.Exists(save)) form = File.ReadAllText(save, Encoding.UTF8).Trim(); } catch { }
            if (string.IsNullOrEmpty(form) || !File.Exists(form))
                using (var f = new OpenFileDialog { Title = "우리 기관 양식을 골라 주세요", Filter = "한글 파일 (*.hwp;*.hwpx)|*.hwp;*.hwpx" })
                {
                    if (f.ShowDialog(this) != DialogResult.OK) return; form = f.FileName;
                    try { Directory.CreateDirectory(Home); File.WriteAllText(save, form, Encoding.UTF8); } catch { }
                }
            try { string copy = CopyName(form, Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory), DateTime.Now); File.Copy(form, copy); File.SetAttributes(copy, FileAttributes.Normal); Process.Start(copy); Say("바탕 화면에 새 문서를 만들었어요.\n" + Path.GetFileName(copy)); }
            catch (Exception e) { Say("양식을 열지 못했어요. [다른 양식 고르기]로 다시 골라 주세요."); Log(e); }
        }
        public static string CopyName(string form, string folder, DateTime now)
        {
            string stem = Path.GetFileNameWithoutExtension(form) + "_" + now.ToString("yyyyMMdd"), ext = Path.GetExtension(form), path = Path.Combine(folder, stem + ext);
            for (int i = 2; File.Exists(path); i++) path = Path.Combine(folder, stem + "_" + i + ext);
            return path;
        }
    }

    static class Program
    {
        [DllImport("user32.dll")] static extern bool SetProcessDPIAware();
        [STAThread]
        static void Main()
        {
            try { SetProcessDPIAware(); } catch { }
            Application.EnableVisualStyles(); Application.SetCompatibleTextRenderingDefault(false); Application.Run(new Remote());
        }
    }
}
