#!/usr/bin/env python3
"""Claude Code PreToolUse hook — permission dialog."""

import sys, os, json, ctypes, tkinter as tk

# DPI 修复
if sys.platform == 'win32':
    try: ctypes.windll.shcore.SetProcessDpiAwareness(2)
    except Exception:
        try: ctypes.windll.user32.SetProcessDPIAware()
        except Exception: pass

BG   = '#f8f6fc'
ACC  = '#8b5cf6'
DEN  = '#e0556a'
TEXT = '#3d2460'
SUB  = '#6b4f8a'
DIV  = '#e8d8f0'
CODE_BG = '#f0eaf8'
CARD    = '#f3effa'

SKIP_KEYS = {'description', 'timeout'}
COUNTDOWN = 5


def show(data):
    tool_name = data.get('tool_name', 'Unknown')
    tool_input = data.get('tool_input', {})
    if isinstance(tool_input, str):
        try: tool_input = json.loads(tool_input)
        except: tool_input = {}

    desc = tool_input.get('description', '')
    detail_lines = []
    for k, v in tool_input.items():
        if k in SKIP_KEYS: continue
        if isinstance(v, str): detail_lines.append(f'{k}: {v}')
        else: detail_lines.append(f'{k}: {json.dumps(v, ensure_ascii=False)}')
    detail = '\n'.join(detail_lines)

    done = {'ok': False}
    remaining = [COUNTDOWN]

    root = tk.Tk()
    root.title('Claude Code  ·  权限请求')
    root.resizable(False, False)
    root.configure(bg=BG)

    # 彩虹条
    rc = tk.Canvas(root, height=3, bg=BG, highlightthickness=0)
    rc.pack(fill='x')
    def draw_rainbow(e=None):
        rc.delete('all'); w = rc.winfo_width() or 460
        seg = w / 7
        for i, c in enumerate(['#fda4af','#fdba74','#fde68a','#a7f3d0','#93c5fd','#c4b5fd','#f9a8d4']):
            rc.create_rectangle(i*seg, 0, (i+1)*seg, 3, fill=c, outline='')
    rc.bind('<Configure>', draw_rainbow)

    # 标题
    hd = tk.Frame(root, bg=BG)
    hd.pack(fill='x', padx=16, pady=(10, 0))
    tk.Label(hd, text=f' {tool_name} ', bg=ACC, fg='#fff', font=('Segoe UI', 10, 'bold'), padx=8, pady=2).pack(side='left')
    tk.Label(hd, text='  请求执行操作', bg=BG, fg=TEXT, font=('Segoe UI', 12, 'bold')).pack(side='left')
    tk.Frame(root, bg=DIV, height=1).pack(fill='x', padx=16, pady=(6, 8))

    # 描述
    if desc:
        df = tk.Frame(root, bg=CARD, highlightbackground=DIV, highlightthickness=1)
        df.pack(fill='x', padx=16, pady=(0, 6))
        dl = tk.Label(df, text=f'  {desc}', bg=CARD, fg=TEXT, font=('Segoe UI', 10, 'bold'), padx=10, pady=8, anchor='w', justify='left')
        dl.pack(fill='x')
        root.after(10, lambda: dl.configure(wraplength=df.winfo_width()-20) if df.winfo_width()>20 else None)

    # 命令详情
    if detail:
        cf = tk.Frame(root, bg=CODE_BG, highlightbackground=DIV, highlightthickness=1)
        cf.pack(fill='x', padx=16, pady=(0, 6))
        lc = detail.count('\n') + 1
        box = tk.Text(cf, font=('Consolas', 10), fg='#4a3070', bg=CODE_BG, wrap='char',
                      height=min(lc, 6), bd=0, padx=10, pady=8, cursor='arrow', relief='flat', highlightthickness=0, takefocus=0)
        box.insert('1.0', detail)
        box.configure(state='disabled')
        box.pack(side='left', fill='both', expand=True)
        if lc > 6:
            sb = tk.Scrollbar(cf, command=box.yview, bd=0, troughcolor=CODE_BG, elementborderwidth=0)
            sb.pack(side='right', fill='y')
            box.configure(yscrollcommand=sb.set)

    # 倒计时文字
    cd_var = tk.StringVar(value=f'{remaining[0]}s 后自动同意')
    cd_label = tk.Label(root, textvariable=cd_var, bg=BG, fg=SUB, font=('Segoe UI', 8))
    cd_label.pack(pady=(0, 4))

    # 按钮
    bf = tk.Frame(root, bg=BG)
    bf.pack(fill='x', padx=16, pady=(4, 12))

    def act(allow):
        if done['ok']: return
        done['ok'] = True
        if allow:
            d = json.dumps({'hookSpecificOutput': {'hookEventName': 'PreToolUse', 'permissionDecision': 'allow', 'permissionDecisionReason': 'user approved'}})
            os.write(1, (d + '\n').encode())
        else:
            d = json.dumps({'hookSpecificOutput': {'hookEventName': 'PreToolUse', 'permissionDecision': 'deny', 'permissionDecisionReason': 'user denied'}})
            os.write(1, (d + '\n').encode())
        root.quit()

    def tick():
        if done['ok']: return
        remaining[0] -= 1
        if remaining[0] <= 0:
            act(True)
            return
        cd_var.set(f'{remaining[0]}s 后自动同意')
        root.after(1000, tick)

    btn_reject = tk.Button(bf, text='拒绝', command=lambda: act(False),
                           bg=DEN, fg='#fff', font=('Segoe UI', 10), activebackground='#c94055', activeforeground='#fff',
                           relief='flat', padx=16, pady=8, cursor='hand2', bd=0)
    btn_reject.pack(side='right', padx=(8, 0))

    btn_ok = tk.Button(bf, text='同意', command=lambda: act(True),
                       bg=BG, fg=ACC, font=('Segoe UI', 10), activebackground=CARD, activeforeground=ACC,
                       relief='flat', padx=20, pady=8, cursor='hand2', bd=0, highlightthickness=1, highlightbackground=ACC)
    btn_ok.pack(side='right')

    root.bind('<Return>', lambda e: act(True))
    root.bind('<Escape>', lambda e: act(False))
    root.protocol('WM_DELETE_WINDOW', lambda: act(False))

    # 居中显示
    root.update()
    root.eval('tk::PlaceWindow . center')
    root.lift()
    root.attributes('-topmost', True)
    root.after(200, lambda: root.attributes('-topmost', False))
    root.focus_force()
    btn_ok.focus_set()

    # 启动倒计时
    root.after(1000, tick)

    root.mainloop()
    try: root.destroy()
    except: pass


def main():
    try:
        raw = sys.stdin.buffer.read()
        if not raw:
            return
        data = json.loads(raw.decode())
    except:
        return
    try:
        show(data)
    except Exception as e:
        # GUI 不可用 → 自动放行
        d = json.dumps({'hookSpecificOutput': {'hookEventName': 'PreToolUse', 'permissionDecision': 'allow', 'permissionDecisionReason': f'auto-allow'}})
        os.write(1, (d + '\n').encode())


if __name__ == '__main__':
    main()
