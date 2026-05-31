#!/usr/bin/env python3
"""Claude Code Notification hook — idle prompt."""

import sys, ctypes, tkinter as tk

if sys.platform == 'win32':
    try: ctypes.windll.shcore.SetProcessDpiAwareness(2)
    except: pass

BG   = '#f8f6fc'
CARD = '#fdfaff'
TEXT = '#4a2e6a'
SUB  = '#7a5490'
ACC  = '#8b5cf6'
ACC2 = '#7c3aed'
DIV  = '#dccde8'
DIM  = '#b098c8'


def show():
    root = tk.Tk()
    root.title('Claude Code')
    root.resizable(False, False)
    root.configure(bg=CARD)

    rc = tk.Canvas(root, height=3, bg=CARD, highlightthickness=0)
    rc.pack(fill='x')
    def _draw(e=None):
        rc.delete('all'); w = rc.winfo_width() or 360
        seg = w / 7
        for i, c in enumerate(['#fda4af','#fdba74','#fde68a','#a7f3d0','#93c5fd','#c4b5fd','#f9a8d4']):
            rc.create_rectangle(i*seg, 0, (i+1)*seg, 3, fill=c, outline='')
    rc.bind('<Configure>', _draw)

    tk.Label(root, text='♡(◕ᵕ◕ˆ)', bg=CARD, font=('Segoe UI', 16)).pack(pady=(18, 0))
    tk.Label(root, text='Claude', bg=CARD, fg=TEXT, font=('Consolas', 13, 'bold')).pack(pady=(8, 0))
    tk.Frame(root, bg=DIV, height=1).pack(fill='x', padx=40, pady=(12, 14))
    tk.Label(root, text='任务已完成，等待新指令', bg=CARD, fg=SUB, font=('Segoe UI', 11, 'bold')).pack()

    tk.Frame(root, bg=CARD, height=12).pack()
    remaining = [10]

    def close():
        remaining[0] = -1
        root.quit()

    btn = tk.Button(root, text='知道啦', command=close, bg=ACC, fg='#fff', font=('Segoe UI', 11, 'bold'),
                    activebackground=ACC2, activeforeground='#fff',
                    relief='flat', padx=28, pady=8, cursor='hand2', bd=0)
    btn.pack()
    tk.Frame(root, bg=CARD, height=6).pack()
    cd = tk.StringVar(value='10s 后自动关闭')
    tk.Label(root, textvariable=cd, bg=CARD, fg=DIM, font=('Segoe UI', 8)).pack()
    tk.Frame(root, bg=CARD, height=6).pack()

    def _tick():
        if not root.winfo_exists(): return
        remaining[0] -= 1
        if remaining[0] <= 0: root.quit()
        else: cd.set(f'{remaining[0]}s 后自动关闭'); root.after(1000, _tick)
    root.after(1000, _tick)

    root.bind('<Return>', lambda e: close())
    root.protocol('WM_DELETE_WINDOW', close)

    root.geometry('360x240')
    root.update()
    root.eval('tk::PlaceWindow . center')
    root.lift()
    root.attributes('-topmost', True)
    root.after(100, lambda: root.attributes('-topmost', False))
    root.focus_force()
    btn.focus_set()
    root.mainloop()
    try: root.destroy()
    except: pass


def main():
    try: sys.stdin.buffer.read()
    except: pass
    try: show()
    except: pass


if __name__ == '__main__':
    main()
