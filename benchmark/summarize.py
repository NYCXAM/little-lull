"""Tabulate only complete trials, with paired differences between adjacent stages."""
import csv
import statistics as stats
import sys
from pathlib import Path

NAMES = ["关闭", "空闲会话", "取帧", "GPU 缩小", "回读", "分析"]


def summarize(path):
    with path.open(encoding="utf-8-sig") as stream:
        raw = list(csv.DictReader(stream))
    rows = {(int(r["rep"]), int(r["stage"])): r for r in raw}
    reps = sorted(set(i for i, _ in rows))
    if (len(reps)<3 or len(raw)!=6*len(reps) or len(set(r["api"] for r in raw))!=1
            or any((i,s) not in rows for i in reps for s in range(6))):
        raise ValueError("Need at least three complete trials of one API")
    def values(s, key):
        return [float(rows[i,s][key]) for i in reps]
    def fmt(v):
        return f"{stats.median(v):.4f} [{min(v):.4f}, {max(v):.4f}]"
    def metric(s, key):
        v=values(s,key)
        return "—" if min(v)<0 else fmt(v)
    def delta(s,key):
        if not s:
            return "—"
        a,b=values(s,key), values(s-1,key)
        return "—" if min(a+b)<0 else fmt([x-y for x,y in zip(a,b)])
    def table(head, fn):
        print("| 阶段 | "+" | ".join(head)+" |")
        print("|---"*(len(head)+1)+"|")
        for s,name in enumerate(NAMES):
            print("| "+name+" | "+" | ".join(fn(s))+" |")
        print()
    print(f'# {raw[0]["api"].upper()} · {len(reps)} 轮\n')
    print("各轮中位数 [最小, 最大]。增量为同轮本阶段减上一阶段，各行按阶段编号对齐。负增量可能来自测量噪声。\n")
    keys=["cpu_core_pct","gpu_sum_pct","gpu_copy_pct","active_mb"]
    table(["单核 CPU %","进程 GPU 引擎合计 %","进程 Copy %","工作集 MiB"],
          lambda s:[metric(s,k) for k in keys])
    table(["CPU 增量 pp","GPU 增量 pp","Copy 增量 pp","工作集增量 MiB"],
          lambda s:[delta(s,k) for k in keys])
    table(["有效样本合计","超时合计","主动丢弃合计","成功处理 p50 ms","成功处理 p95 ms","计划到完成 p95 ms"],
          lambda s:[str(int(sum(values(s,k)))) for k in ("samples","misses","discarded")]
          +[metric(s,k) for k in ("wall_p50","wall_p95","latency_p95")])
    table(["全部取帧尝试 p50 ms","缩小提交 p50 ms","回读等待 p50 ms","分析及解除映射 p50 ms","绘制循环 p95 ms","绘制循环 p99 ms"],
          lambda s:[metric(s,k) for k in ("attempts_p50","dispatch_p50","read_p50","analysis_p50","draw_p95","draw_p99")])
    if "system_cpu" in raw[0]:
        table(["系统 CPU %","系统 GPU 引擎合计 %","系统 Copy %"],
              lambda s:[metric(s,k) for k in ("system_cpu","system_gpu","system_copy")])


if __name__=="__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    summarize(Path(sys.argv[1]))
