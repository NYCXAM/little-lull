"""Summarize within-run changes. The two APIs must have the same trial structure."""
import csv
from pathlib import Path
from statistics import median
import sys

ROOT=Path(__file__).resolve().parent/"results"


def compare(api):
    with (ROOT/f"{api}-monitor.csv").open(encoding="utf-8-sig") as f:
        rows=list(csv.DictReader(f))
    assert len(rows)==18 and all(r["api"]==api+"-monitor" for r in rows)
    by={(int(r["rep"]),int(r["stage"])):r for r in rows}
    def vals(stage,k):
        return [float(by[i,stage][k]) for i in range(3)]
    def series(v):
        return f"{median(v):.3f} [{min(v):.3f}, {max(v):.3f}]"
    def diff(stage,k):
        a,b=vals(stage,k),vals(0,k)
        return "无计数" if min(a+b)<0 else series([x-y for x,y in zip(a,b)])
    print(f"## {api.upper()}\n")
    print("相对同轮关闭档的变化，三轮中位数 [最小值, 最大值]。CPU 和 GPU 用百分点，内存用 MiB。\n")
    print("| 阶段 | CPU 单核 | 进程 GPU 合计 | 系统 GPU 合计 | 系统 Copy | 工作集 |")
    print("|---|---|---|---|---|---|")
    for s,name in enumerate(["空闲","取帧","缩小","回读","分析"],1):
        keys=["cpu_core_pct","gpu_sum_pct","system_gpu","system_copy","active_mb"]
        print("| "+name+" | "+" | ".join(diff(s,k) for k in keys)+" |")
    print()
    for k in ("samples","misses","discarded","wall_p50","wall_p95","latency_p50","latency_p95","read_p50","draw_p99"):
        print(f"- {k}　{series(vals(5,k))}")
    print()


if __name__=="__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    for api in sys.argv[1:] or ["dxgi","wgc"]:
        compare(api)
