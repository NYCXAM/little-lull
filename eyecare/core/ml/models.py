"""Zero-dependency pure-Python online local small models for personal behavior prediction.

Three lightweight models:
1. AcceptPredictor: Online L2 logistic regression predicting P(accept | context & trigger).
2. BreakThresholdModel: Online L2 ridge regression predicting personal comfortable load multiplier in [0.78, 1.22].
3. TaskClassifier: Softmax linear model with heuristic prior + Markov temporal smoothing,
   fine-tuned online from user timeline annotations.

All models track online shadow evaluation vs heuristic baselines before ever participating in decisions.
"""
import math

TASK_CLASSES = ("阅读", "编程编辑", "视频", "游戏", "其他")

ACCEPT_FEATURE_NAMES = (
    "负荷占比", "连续时长", "当日累积", "时段正弦", "时段余弦",
    "阈值直弹", "编程停顿", "工作停顿", "切窗空档", "游戏退出",
    "视频暂停", "近期输入强度", "当前停手时长", "同时段历史接受率",
)

THRESHOLD_FEATURE_NAMES = (
    "近距文字占比", "亮度刺激占比", "动态画面占比", "持续交互占比",
    "残余疲劳债", "时段正弦", "时段余弦", "夜间", "当日用眼", "读写任务",
)


def _sigmoid(z):
    if z >= 0:
        e = math.exp(-min(40.0, z))
        return 1.0 / (1.0 + e)
    e = math.exp(max(-40.0, z))
    return e / (1.0 + e)


def _clamp(v, lo, hi):
    return max(lo, min(hi, v))


def _dot(a, b):
    return sum(x * y for x, y in zip(a, b))


def extract_accept_features(*, load_ratio, streak_s, daily_s, hour, trigger,
                            effort, quiet_s, hour_accept_prior=0.5):
    angle = 2.0 * math.pi * (hour % 24) / 24.0
    return [
        round(_clamp(load_ratio, 0.0, 2.0) / 1.5, 4),
        round(_clamp(streak_s / 3600.0, 0.0, 2.0), 4),
        round(_clamp(daily_s / 28800.0, 0.0, 1.5), 4),
        round(math.sin(angle), 4),
        round(math.cos(angle), 4),
        1.0 if trigger == "threshold" else 0.0,
        1.0 if trigger == "code_pause" else 0.0,
        1.0 if trigger == "work_pause" else 0.0,
        1.0 if trigger == "window_switch" else 0.0,
        1.0 if trigger == "post_game" else 0.0,
        1.0 if trigger == "video_pause" else 0.0,
        round(_clamp(effort, 0.0, 1.0), 4),
        round(_clamp(quiet_s / 15.0, 0.0, 1.0), 4),
        round(_clamp(hour_accept_prior if hour_accept_prior is not None else 0.5, 0.0, 1.0), 4),
    ]


def extract_threshold_features(*, dimensions, debt_ratio, hour, night, daily_s, is_text_task):
    near = float(dimensions.get("near", 0.0))
    glare = float(dimensions.get("glare", 0.0))
    dyn = float(dimensions.get("dynamic", 0.0))
    inter = float(dimensions.get("interaction", 0.0))
    total = max(1.0, near + glare + dyn + inter + float(dimensions.get("cumulative", 0.0)))
    angle = 2.0 * math.pi * (hour % 24) / 24.0
    return [
        round(near / total, 4),
        round(glare / total, 4),
        round(dyn / total, 4),
        round(inter / total, 4),
        round(_clamp(debt_ratio, 0.0, 1.0), 4),
        round(math.sin(angle), 4),
        round(math.cos(angle), 4),
        1.0 if night else 0.0,
        round(_clamp(daily_s / 28800.0, 0.0, 1.5), 4),
        1.0 if is_text_task else 0.0,
    ]


class AcceptPredictor:
    """Online L2-regularized logistic regression predicting reminder acceptance probability."""
    DIM = len(ACCEPT_FEATURE_NAMES)
    MAX_SAMPLES = 240
    MIN_READY = 20

    def __init__(self, saved=None):
        saved = saved or {}
        w = saved.get("weights")
        self.weights = [float(x) for x in w] if isinstance(w, list) and len(w) == self.DIM else [0.0] * self.DIM
        self.bias = float(saved.get("bias", 0.0))
        self.samples = list(saved.get("samples", []))[-self.MAX_SAMPLES:]
        self.count = int(saved.get("count", len(self.samples)))
        self.positives = int(saved.get("positives", sum(1 for s in self.samples if s[1] >= 0.5)))
        self.negatives = int(saved.get("negatives", sum(1 for s in self.samples if s[1] < 0.5)))
        self.shadow_n = int(saved.get("shadow_n", 0))
        self.shadow_correct = int(saved.get("shadow_correct", 0))
        self.base_correct = int(saved.get("base_correct", 0))
        self.model_brier = float(saved.get("model_brier", 0.0))
        self.base_brier = float(saved.get("base_brier", 0.0))

    def snapshot(self):
        return dict(
            weights=[round(x, 4) for x in self.weights],
            bias=round(self.bias, 4),
            samples=self.samples[-self.MAX_SAMPLES:],
            count=self.count,
            positives=self.positives,
            negatives=self.negatives,
            shadow_n=self.shadow_n,
            shadow_correct=self.shadow_correct,
            base_correct=self.base_correct,
            model_brier=round(self.model_brier, 4),
            base_brier=round(self.base_brier, 4),
        )

    def reset(self):
        self.__init__()

    def predict(self, x):
        if len(x) != self.DIM:
            return 0.5
        return _sigmoid(_dot(self.weights, x) + self.bias)

    def explain(self, x):
        if len(x) != self.DIM:
            return ""
        contribs = [(self.weights[i] * x[i], ACCEPT_FEATURE_NAMES[i]) for i in range(self.DIM) if abs(x[i]) > 0.05]
        contribs.sort(key=lambda pair: abs(pair[0]), reverse=True)
        top = [f"{name}({'+' if c > 0 else '-'})" for c, name in contribs[:2] if abs(c) >= 0.12]
        return "、".join(top)

    def _fit_step(self, x, y, lr=0.14, l2=0.025):
        p = self.predict(x)
        err = p - y
        for i in range(self.DIM):
            self.weights[i] = _clamp(self.weights[i] - lr * (err * x[i] + l2 * self.weights[i]), -4.0, 4.0)
        self.bias = _clamp(self.bias - lr * err, -3.0, 3.0)

    def observe(self, x, y):
        if len(x) != self.DIM:
            return
        y = _clamp(float(y), 0.0, 1.0)
        # Pre-update shadow evaluation against running base rate (honest online evaluation!).
        if self.count >= 5:
            pred = self.predict(x)
            base_p = (self.positives + 1.0) / (self.count + 2.0)
            self.shadow_n += 1
            self.model_brier += (pred - y) ** 2
            self.base_brier += (base_p - y) ** 2
            if (pred >= 0.5) == (y >= 0.5):
                self.shadow_correct += 1
            if (base_p >= 0.5) == (y >= 0.5):
                self.base_correct += 1
        self.count += 1
        if y >= 0.5:
            self.positives += 1
        else:
            self.negatives += 1
        self.samples.append([[round(v, 4) for v in x], round(y, 3)])
        if len(self.samples) > self.MAX_SAMPLES:
            self.samples = self.samples[-self.MAX_SAMPLES:]
        self._fit_step(x, y, lr=0.18)
        # Lightweight replay over recent window keeps weights well-calibrated in < 0.3 ms.
        recent = self.samples[-40:]
        for sx, sy in recent:
            self._fit_step(sx, sy, lr=0.05)

    @property
    def ready(self):
        if self.count < self.MIN_READY or self.positives < 5 or self.negatives < 5:
            return False
        if self.shadow_n >= 10 and (self.model_brier / self.shadow_n) > (self.base_brier / self.shadow_n) + 0.015:
            return False
        return True

    def summary(self):
        acc = (self.shadow_correct / self.shadow_n) if self.shadow_n else None
        base_acc = (self.base_correct / self.shadow_n) if self.shadow_n else None
        brier = (self.model_brier / self.shadow_n) if self.shadow_n else None
        base_brier = (self.base_brier / self.shadow_n) if self.shadow_n else None
        return dict(
            name="你会不会接受提醒",
            samples=self.count,
            ready=self.ready,
            min_samples=self.MIN_READY,
            accuracy=acc,
            base_accuracy=base_acc,
            brier=brier,
            base_brier=base_brier,
        )


class BreakThresholdModel:
    """Online L2 ridge regression predicting comfortable personal threshold multiplier in [0.78, 1.22]."""
    DIM = len(THRESHOLD_FEATURE_NAMES)
    MAX_SAMPLES = 200
    MIN_READY = 15

    def __init__(self, saved=None):
        saved = saved or {}
        w = saved.get("weights")
        self.weights = [float(x) for x in w] if isinstance(w, list) and len(w) == self.DIM else [0.0] * self.DIM
        self.bias = float(saved.get("bias", 0.0))  # residual around 1.0
        self.samples = list(saved.get("samples", []))[-self.MAX_SAMPLES:]
        self.count = int(saved.get("count", len(self.samples)))
        self.shadow_n = int(saved.get("shadow_n", 0))
        self.model_ae = float(saved.get("model_ae", 0.0))
        self.base_ae = float(saved.get("base_ae", 0.0))

    def snapshot(self):
        return dict(
            weights=[round(x, 4) for x in self.weights],
            bias=round(self.bias, 4),
            samples=self.samples[-self.MAX_SAMPLES:],
            count=self.count,
            shadow_n=self.shadow_n,
            model_ae=round(self.model_ae, 4),
            base_ae=round(self.base_ae, 4),
        )

    def reset(self):
        self.__init__()

    def predict_multiplier(self, x):
        if len(x) != self.DIM:
            return 1.0
        raw = 1.0 + _dot(self.weights, x) + self.bias
        return round(_clamp(raw, 0.78, 1.22), 3)

    def _fit_step(self, x, target_delta, weight=1.0, lr=0.10, l2=0.04):
        pred_delta = _dot(self.weights, x) + self.bias
        err = (pred_delta - target_delta) * weight
        for i in range(self.DIM):
            self.weights[i] = _clamp(self.weights[i] - lr * (err * x[i] + l2 * self.weights[i]), -0.45, 0.45)
        self.bias = _clamp(self.bias - lr * (err + l2 * 0.5 * self.bias), -0.25, 0.25)

    def observe(self, x, target_mult, weight=1.0):
        if len(x) != self.DIM:
            return
        target_mult = _clamp(float(target_mult), 0.75, 1.25)
        target_delta = target_mult - 1.0
        if self.count >= 4:
            pred = self.predict_multiplier(x)
            self.shadow_n += 1
            self.model_ae += abs(pred - target_mult)
            self.base_ae += abs(1.0 - target_mult)
        self.count += 1
        self.samples.append([[round(v, 4) for v in x], round(target_delta, 4), round(float(weight), 2)])
        if len(self.samples) > self.MAX_SAMPLES:
            self.samples = self.samples[-self.MAX_SAMPLES:]
        self._fit_step(x, target_delta, weight=weight, lr=0.12)
        for sx, sd, sw in self.samples[-35:]:
            self._fit_step(sx, sd, weight=sw, lr=0.04)

    @property
    def ready(self):
        if self.count < self.MIN_READY:
            return False
        if self.shadow_n >= 8 and (self.model_ae / self.shadow_n) > (self.base_ae / self.shadow_n) + 0.015:
            return False
        return True

    def effective_multiplier(self, x):
        if not self.ready:
            return 1.0
        alpha = min(1.0, (self.count - self.MIN_READY + 5) / 25.0)
        pred = self.predict_multiplier(x)
        return round(1.0 + alpha * (pred - 1.0), 3)

    def summary(self):
        mae = (self.model_ae / self.shadow_n) if self.shadow_n else None
        base_mae = (self.base_ae / self.shadow_n) if self.shadow_n else None
        return dict(
            name="你适合多久休息一次",
            samples=self.count,
            ready=self.ready,
            min_samples=self.MIN_READY,
            mae=mae,
            base_mae=base_mae,
        )


def _default_task_weights():
    """Heuristic-distilled prior weights for 5 task classes x 15 numeric features.

    Features:
    [0:text, 1:local_density, 2:small, 3:bright, 4:contrast, 5:change, 6:cluster,
     7:typing, 8:wheel, 9:active, 10:effort, 11:pad, 12:code_ctx, 13:pdf_ctx, 14:game_ctx]
    """
    return {
        "阅读": [2.2, 1.4, 0.7, 0.2, 0.2, -1.6, -1.0, -2.0, 1.8, -0.4, -0.8, -2.0, -0.8, 2.8, -3.0],
        "编程编辑": [1.8, 1.0, 0.4, 0.0, 0.2, -1.0, -0.6, 2.8, 0.4, 0.8, 0.5, -2.0, 2.8, -1.2, -3.0],
        "视频": [-1.8, -1.2, -0.5, 0.0, 0.0, 2.6, 2.0, -2.2, -1.2, -1.6, -1.4, -2.0, -1.5, -1.5, -1.5],
        "游戏": [-1.4, -1.0, 0.0, 0.0, 0.0, 1.2, 0.8, 0.2, -0.4, 1.4, 1.8, 3.0, -2.0, -2.0, 3.6],
        "其他": [-0.3, -0.2, 0.0, 0.1, 0.0, 0.0, 0.0, 0.1, 0.2, 0.3, 0.2, -1.5, -0.8, -0.8, -2.0],
    }


def _default_task_bias():
    return {"阅读": -0.2, "编程编辑": -0.3, "视频": -0.2, "游戏": -0.4, "其他": 0.4}


class TaskClassifier:
    """5-class online softmax classifier with Markov temporal smoothing."""
    DIM = 15
    MAX_SAMPLES = 200
    STAY_PROB = 0.86

    def __init__(self, saved=None):
        saved = saved or {}
        defaults_w = _default_task_weights()
        defaults_b = _default_task_bias()
        sw = saved.get("weights", {})
        sb = saved.get("bias", {})
        self.weights = {
            cls: [float(v) for v in sw[cls]] if isinstance(sw.get(cls), list) and len(sw[cls]) == self.DIM else list(defaults_w[cls])
            for cls in TASK_CLASSES
        }
        self.bias = {cls: float(sb.get(cls, defaults_b[cls])) for cls in TASK_CLASSES}
        self.samples = list(saved.get("samples", []))[-self.MAX_SAMPLES:]
        self.labeled = int(saved.get("labeled", len(self.samples)))
        self.correct = int(saved.get("correct", 0))
        self.belief = {cls: 1.0 / len(TASK_CLASSES) for cls in TASK_CLASSES}

    def snapshot(self):
        return dict(
            weights={k: [round(v, 4) for v in vec] for k, vec in self.weights.items()},
            bias={k: round(v, 4) for k, v in self.bias.items()},
            samples=self.samples[-self.MAX_SAMPLES:],
            labeled=self.labeled,
            correct=self.correct,
        )

    def reset(self):
        self.__init__()

    def reset_belief(self):
        self.belief = {cls: 1.0 / len(TASK_CLASSES) for cls in TASK_CLASSES}

    def raw_probs(self, x):
        if len(x) != self.DIM:
            return {cls: 1.0 / len(TASK_CLASSES) for cls in TASK_CLASSES}
        logits = {cls: _dot(self.weights[cls], x) + self.bias[cls] for cls in TASK_CLASSES}
        m = max(logits.values())
        exps = {cls: math.exp(_clamp(v - m, -30.0, 0.0)) for cls, v in logits.items()}
        total = sum(exps.values()) or 1.0
        return {cls: v / total for cls, v in exps.items()}

    def predict_smooth(self, x):
        """Update Markov belief state and return (label, confidence_label, prob)."""
        obs = self.raw_probs(x)
        n = len(TASK_CLASSES)
        switch_p = (1.0 - self.STAY_PROB) / (n - 1)
        next_b = {}
        for cls in TASK_CLASSES:
            trans = self.STAY_PROB * self.belief[cls] + switch_p * (1.0 - self.belief[cls])
            next_b[cls] = max(1e-6, obs[cls] * trans)
        norm = sum(next_b.values()) or 1.0
        self.belief = {cls: v / norm for cls, v in next_b.items()}
        best = max(self.belief, key=self.belief.get)
        prob = self.belief[best]
        conf = "较强" if prob >= 0.72 else "中" if prob >= 0.48 else "弱"
        return best, conf, prob

    def _fit_step(self, x, true_label, lr=0.16, l2=0.015):
        probs = self.raw_probs(x)
        for cls in TASK_CLASSES:
            target = 1.0 if cls == true_label else 0.0
            err = probs[cls] - target
            w = self.weights[cls]
            for i in range(self.DIM):
                w[i] = _clamp(w[i] - lr * (err * x[i] + l2 * w[i]), -6.0, 6.0)
            self.bias[cls] = _clamp(self.bias[cls] - lr * err, -3.0, 3.0)

    def observe(self, x, true_label):
        if len(x) != self.DIM or true_label not in TASK_CLASSES:
            return
        pred = max(self.raw_probs(x), key=self.raw_probs(x).get)
        self.labeled += 1
        if pred == true_label:
            self.correct += 1
        self.samples.append([[round(v, 4) for v in x], true_label])
        if len(self.samples) > self.MAX_SAMPLES:
            self.samples = self.samples[-self.MAX_SAMPLES:]
        self._fit_step(x, true_label, lr=0.22)
        for sx, sy in self.samples[-30:]:
            self._fit_step(sx, sy, lr=0.06)

    def summary(self):
        acc = (self.correct / self.labeled) if self.labeled else None
        return dict(
            name="你在做什么",
            samples=self.labeled,
            ready=self.labeled >= 5,
            min_samples=5,
            accuracy=acc,
        )


class BehaviorModels:
    """Facade managing all three local behavioral models and shadow telemetry."""

    def __init__(self, saved=None):
        saved = saved or {}
        self.accept = AcceptPredictor(saved.get("accept"))
        self.threshold = BreakThresholdModel(saved.get("threshold"))
        self.task = TaskClassifier(saved.get("task"))
        self.last_accept_pred = None
        self.last_accept_explain = ""
        self.last_threshold_mult = 1.0
        self.last_task_pred = ("其他", "弱", 0.2)

    def snapshot(self):
        return dict(
            accept=self.accept.snapshot(),
            threshold=self.threshold.snapshot(),
            task=self.task.snapshot(),
        )

    def reset(self):
        self.accept.reset()
        self.threshold.reset()
        self.task.reset()
        self.last_accept_pred = None
        self.last_accept_explain = ""
        self.last_threshold_mult = 1.0
        self.last_task_pred = ("其他", "弱", 0.2)

    def status_summary(self, assist_enabled=False):
        return dict(
            mode="已用于调整提醒" if assist_enabled else "只学习，不改变提醒",
            accept=self.accept.summary(),
            threshold=self.threshold.summary(),
            task=self.task.summary(),
            last_accept_pred=self.last_accept_pred,
            last_accept_explain=self.last_accept_explain,
            last_threshold_mult=self.last_threshold_mult,
            last_task_pred=self.last_task_pred,
        )
