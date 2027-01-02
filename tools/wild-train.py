#!/usr/bin/env python3
"""Fit compact action-value models from a synthetic encounter bandit."""

import argparse
import json
import os
import re
from pathlib import Path

os.environ["OPENBLAS_NUM_THREADS"] = "1"
os.environ["OMP_NUM_THREADS"] = "1"
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
FIRST = ("pilferer", "sentinel", "scavenger", "hunter")
ACTIONS = ("wander", "challenge", "raid", "flee", "follow", "offer", "rouse", "circle", "glean",
           "intercept", "share", "mediate")
GOALS = ("eat", "befriend", "defend", "hunt", "escape", "rest", "injury", "cover", "effort",
         "soothe", "care", "angle", "glean", "guard", "solitude", "duel", "stand",
         "protect", "give", "peace", "escort", "patrol", "travel", "sneak", "divert", "sally")
SENSES, WIDTH = 18, 32


def sample(rng, n):
    # Include strangers, encounters in progress, and homes with empty bins.
    x = rng.integers(0, 101, (n, SENSES))
    x[:, 2] *= rng.random(n) < .41
    x[:, 4] = (x[:, 4] + 12) // 25 * 25
    x[:, 5] *= rng.random(n) < .69
    x[:, 6] *= rng.random(n) < .21
    x[:, 8] *= rng.random(n) < .46
    x[:, 10] *= rng.random(n) < .75
    x[:, 12] = np.where(rng.random(n)<.55, 100, x[:, 12])
    fresh = slice(0, n // 3)
    x[fresh, 0] = rng.integers(20, 91, n // 3)
    x[fresh, 1] %= 21
    x[fresh, 2] = 0
    x[fresh, 7] %= 21
    x[fresh, 8] = 0
    x[fresh, 10] %= 21
    x[fresh, 11] %= 33
    x[n//4:n//3, 8] = rng.integers(20, 100, n//3-n//4)
    # Include close, immediate danger. These cases are uncommon, but
    # otherwise swamped by the many opportunities to stay out of trouble.
    close = slice(0, n//50)
    x[close, 3] = rng.integers(76, 98, n//50)
    x[close, 8] = rng.integers(79, 101, n//50)
    x[close, 12] = 100
    # Both road and yard contexts include hostile wind-ups, empty
    # hands and weary visitors. An invitation requires some prior trust.
    bonded = rng.random(n) < .23
    x[:, 14] = bonded * 100
    x[bonded, 2] = rng.integers(30, 101, bonded.sum())
    x[:, 15] *= rng.random(n) < .34
    x[:, 16] = np.maximum(x[:, 11], x[:, 16])
    x[:, 17] = 100 * (rng.random(n) < np.where(bonded, .58, .22))
    return x


def outcomes(x, rng=None):
    """One uncertain counterfactual per action. Validation uses expectations."""
    (h, fear, trust, near, pack, bins, offer, tired, danger, dust, need, worn,
     ready, close, bond, hostile, visitor, stores) = x.T / 100
    loyalty = np.maximum(bond, trust)
    unseen = (1-.71*near)*(.6+.4*pack)

    def event(chance):
        p = np.clip(chance, 0, 1)
        return p if rng is None else (rng.random(len(x)) < p)

    def returns(**terms):
        result = np.zeros((len(x), len(GOALS)))
        for k, v in terms.items():
            result[:, GOALS.index(k)] = v
        return result

    exposure = (.18 + .82*near) * (.92 - .36*pack)
    alarm = (.67*fear + .68*danger) * (.48 + .52*near)
    work = .24 + .34*tired + .13*dust
    rest = returns(rest=.14 + .50*tired + .085*dust,
                   travel=(.09+.42*dust+.34*(1-near))*(1-.48*loyalty),
                   injury=event(exposure*danger*.64))
    win = event((.28+.72*near)*(.77+.22*pack)*(1-.65*tired)*(1-.58*fear)*
                (1-.25*danger)*(.48+.52*ready))
    fight = returns(defend=win*(.4+.56*pack+.85*danger)*(1-loyalty),
                    cover=win*danger*(.25+.75*pack)*(1-loyalty),
                    guard=win*close*(.45+.55*bins)*(1-loyalty),
                    # Close danger can outweigh the urge to run for a
                    # rested animal. A familiar face still lowers that urge.
                    stand=near*danger*ready*(1-loyalty)*(1-.6*fear)*(1-.4*tired)*(1.22-.32*pack),
                    patrol=win*close*(1-.76*bins)*(1-loyalty),
                    sally=win*ready*(.36+.64*worn)*(1-loyalty),
                    duel=win*(1-.78*pack)*ready*(1-loyalty),
                    hunt=win*(.69+.65*h)*(1-loyalty),
                    injury=event(.06+.20*(1-pack)+.30*danger+.22*fear), effort=work*.68)
    pantry = event((bins>0)*(.18+.80*np.sqrt(bins))*(1-.33*dust)*(.62+.38*close))
    raid = returns(eat=pantry*(h+.08), befriend=-.45*loyalty,
                   sneak=pantry*(.32+.65*unseen+.49*hostile)*(1-loyalty),
                   patrol=pantry*unseen*bins*(1-loyalty),
                   injury=event(.05+exposure*(.17+.55*danger+.29*fear)), effort=work*(1.1-.65*close))
    flee = returns(escape=alarm*(1.12-.38*pack), solitude=(.77*near+.48*pack)*(1-loyalty), sally=near*(1-ready)*(1-loyalty), effort=work*.54)
    accepted = event((.55+.38*near)*(1-.72*danger)*(1-.40*fear))
    follow = returns(befriend=accepted*(.51+.96*trust), care=accepted*worn*(.22+.78*trust),
                     escort=accepted*(.47+.53*pack)*(.65+.35*loyalty), effort=work*.46,
                     injury=event(exposure*(.10+.71*danger)*(1-loyalty)))
    gift = event((offer>0)*(.77+.23*offer)*(1-.33*danger))
    feed = returns(eat=gift*(h+.16), befriend=gift*.47, effort=work*.33,
                   injury=event(.06*exposure*danger))
    # A distressed nearby peer may be too frightened to count as support.
    settle = event((need>0)*(.68+.25*pack)*(1-.48*danger)*(1-.25*tired))
    rouse = returns(soothe=settle*need, effort=work*.35, injury=event(.18*danger*near))
    flank = event((.45+.5*near)*(1-.5*fear)*(1-.40*tired))
    circle = returns(angle=flank*(.35+.62*(1-ready)+.37*worn)*(1-.72*trust),
                     divert=flank*(.21+.61*pack+.42*hostile),
                     patrol=flank*close*(1-bins)*(1-loyalty),
                     effort=work*.41, injury=event(exposure*.23*danger))
    windfall = event((.81-.40*dust)*(1-.24*tired))
    glean = returns(eat=windfall*h*.38, glean=windfall*(.17+.64*h), effort=work*.48)
    # Standing between a charging animal and a friend can hurt. A calmer
    # approach works best before the distance closes. Sharing is costly
    # when hungry and requires a real provision at the point of contact.
    ally = (.68*bond+.32*trust) + .33*trust*(1-bond)
    reach = event((hostile>0)*(.24+.76*hostile)*(1-.27*tired))
    intercept = returns(protect=reach*ally*(.84+.28*visitor),
                        injury=event(.18+.14*fear), effort=work*.43)
    offered = event(stores*(.68+.32*near)*(1-.43*hostile))
    share = returns(give=offered*ally*(.31+.82*visitor),
                    eat=-.18*h*stores, effort=work*.42)
    heard = event((hostile>0)*(.96-.28*hostile)*(1-.56*fear))
    mediate = returns(peace=heard*ally*(.91+.31*need),
                      injury=event(.04+.17*hostile), effort=work*.31)
    return np.stack((rest, fight, raid, flee, follow, feed, rouse, circle, glean,
                     intercept, share, mediate), axis=1)


def encode(x):
    present = (x[:, [5, 6, 15]] > 0) * 100
    return np.column_stack((x, present, np.full(len(x), 100)))


def fit(rng, features, rewards, records):
    # A shared hidden representation within one animal's possible choices.
    # Observations describe only the choice the animal actually made.
    # A mask prevents missing counterfactuals from becoming zero rewards.
    synthetic = len(features)
    if records:
        states, targets, counts = zip(*records)
        features = np.vstack((features, np.repeat(states, counts, axis=0)))
        rewards = np.vstack((rewards, np.repeat(targets, counts, axis=0)))
        # Interleave observations without changing the initialization
        # or shuffle order of any synthetic training batch.
        extra_rng = np.random.default_rng(612)
    x = encode(features) / 100
    w = rng.normal(size=(x.shape[1], WIDTH)) * .29
    w[-1] = .15
    v = rng.normal(size=(WIDTH+1, len(ACTIONS))) * .12
    a, b = np.zeros_like(w), np.zeros_like(v)
    c, d = np.zeros_like(w), np.zeros_like(v)
    for epoch in range(24):
        rate = .005 * (.5 ** (epoch // 8))
        batches = np.array_split(rng.permutation(synthetic), synthetic//256)
        if records:
            extra = np.array_split(extra_rng.permutation(len(x)-synthetic)+synthetic,
                                   len(batches))
        for i, idx in enumerate(batches):
            if records and len(extra[i]):
                idx = np.concatenate((idx, extra[i]))
            batch = x[idx]
            hidden = np.maximum(0, batch @ w)
            y = np.column_stack((hidden, np.ones(len(idx))))
            error = (y @ v - rewards[idx]) / len(idx)
            if records:
                error[np.isnan(error)] = 0
            dw = batch.T @ ((error @ v[:-1].T) * (hidden > 0))
            dv = y.T @ error
            for weights, gradient, mean, square in ((w,dw,a,c), (v,dv,b,d)):
                mean *= .90
                mean += .10 * gradient
                square *= .99
                square += .01 * gradient**2
                weights -= rate * mean / (np.sqrt(square) + 1e-8)
    return tuple(np.rint(m.T * 256).astype(np.int64) for m in (w, v))


def values(x, weights):
    w, v = weights
    h = np.maximum(0, encode(x) @ w.T + 64) // 128
    scores = np.column_stack((h, np.full(len(x), 200))) @ v.T
    return scores / (200 * 256)


def render(roles, weights):
    def row(x):
        return "{" + ",".join(str(i) for i in x) + "}"
    lines = ["// Role order: " + json.dumps(roles, separators=(",", ":")),
             "// Generated by tools/wild-train.py.",
             "#define WILD_MODEL_COUNT " + str(len(roles)),
             "#ifdef WILD_CAPTURE",
             "const char *const wild_roles[WILD_MODEL_COUNT] = {" +
             ",".join(json.dumps(role) for role in roles) + "};",
             "#endif",
             "static const WildPolicy wild_policies[WILD_MODEL_COUNT] = {"]
    for role, model in zip(roles, weights):
        lines.append("    { // " + role)
        for layer in model:
            if np.max(np.abs(layer)) > 1792:
                raise ValueError("Coefficient outside the signed inference budget")
            lines += ["        {", *("            "+row(r)+"," for r in layer), "        },"]
        lines.append("    },")
    return "\n".join(lines + ["};", ""])


def bounded(x, lo, hi):
    return type(x) in (int, float) and lo <= x <= hi


def read_goals(folder, overrides):
    roles = json.loads((folder / "roles.json").read_text())
    if (not isinstance(roles, list) or tuple(roles[:4]) != FIRST or len(roles) > 64 or
            any(not isinstance(k, str) or len(k) > 32 or k == "roles" or
                not re.fullmatch("[a-z][a-z0-9]*(?:-[a-z0-9]+)*", k) for k in roles) or
            len(set(roles)) != len(roles)):
        raise ValueError("Invalid role registry")
    files = {role: folder / (role + ".json") for role in roles}
    for path in overrides:
        if path.stem not in roles:
            raise ValueError("Name each alternate card after a registered role")
        files[path.stem] = path
    profiles = {}
    for role, path in files.items():
        goals = json.loads(path.read_text())
        if (not isinstance(goals, dict) or not set(GOALS[:9]) <= set(goals) <= set(GOALS)
                or any(not bounded(g, -3, 3) for g in goals.values())):
            raise ValueError(f"Invalid goals for {role}")
        profiles[role] = np.array([goals.get(k,0) for k in GOALS])
    return profiles


def observations(paths, profiles, limit):
    records = {k: [] for k in profiles}
    used = {k: 0 for k in profiles}
    for path in paths:
        with path.open() as f:
            for i, line in enumerate(f, 1):
                if not line.strip():
                    continue
                row = json.loads(line)
                if not isinstance(row, dict) or set(row) != {"model","state","intent","outcomes","weight"}:
                    raise ValueError(f"Invalid observation at {path}:{i}")
                role, state, act = row["model"], row["state"], row["intent"]
                changes, n = row["outcomes"], row["weight"]
                if (not isinstance(role, str) or role not in profiles or act not in ACTIONS or
                        not isinstance(state, list) or len(state) not in (10, 14, SENSES) or
                        any(type(v) is not int or not 0<=v<=100 for v in state) or
                        not isinstance(changes, dict) or not changes or
                        not set(changes).issubset(GOALS) or
                        any(not bounded(v, -2, 2) for v in changes.values()) or
                        type(n) is not int or not 1<=n<=512 or used[role]+n>limit):
                    raise ValueError(f"Invalid or excessive observation at {path}:{i}")
                if len(state) == 10:
                    state.extend((0,0,100,50))
                if len(state) == 14:
                    state.extend((0,0,0,0))
                used[role] += n
                score = np.full(len(ACTIONS), np.nan)
                signal = [changes.get(k,0) for k in GOALS]
                score[ACTIONS.index(act)] = profiles[role] @ signal
                records[role].append((state, score, n))
    return records


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--seed", type=int, default=1953)
    parser.add_argument("--samples", type=int, default=32768)
    parser.add_argument("--goals", type=Path, default=ROOT/"world/wild-goals")
    parser.add_argument("--inspect", metavar="ROLE", help="Fit only this role and print its report without exporting")
    parser.add_argument("--goal", type=Path, action="append", default=[], help="Override one role by filename")
    parser.add_argument("--records", type=Path, action="append", default=[], help="Optional JSONL outcomes")
    parser.add_argument("--field", type=Path, help="Separate native JSONL visits reserved for calibration")
    parser.add_argument("--save-baseline", type=Path, help="Write seed policy arrays (.npz) for field comparison")
    parser.add_argument("--baseline", type=Path, help="Compare the same field observations against saved seed arrays")
    parser.add_argument("--out", type=Path, help="Export policies here (default engine/wild_weights.inc)")
    args = parser.parse_args()
    if not 1024 <= args.samples <= 262144 or args.seed < 0:
        parser.error("Use 1024 to 262144 samples and a nonnegative seed")
    try:
        profiles = read_goals(args.goals, args.goal)
        if args.inspect is not None:
            if args.inspect not in profiles:
                raise ValueError("Unknown role " + args.inspect)
            if args.out or args.save_baseline:
                raise ValueError("--inspect never exports a model")
        records = observations(args.records, profiles, args.samples)
        if args.field and any(args.field.resolve() == path.resolve() for path in args.records):
            raise ValueError("Keep field visits separate from training records")
        field = observations([args.field] if args.field else [], profiles, args.samples)
        if args.baseline:
            if not args.field:
                raise ValueError("Comparing a baseline requires a field file")
            with np.load(args.baseline, allow_pickle=False) as seed:
                if seed["roles"].tolist() != list(profiles):
                    raise ValueError("Mismatched baseline role order")
                baseline = list(zip(seed["hidden"], seed["value"]))
    except (OSError, ValueError) as e:
        parser.error(str(e))

    rng = np.random.default_rng(args.seed)
    examples = sample(rng, args.samples)
    train = outcomes(examples, rng)
    hold = sample(np.random.default_rng([99117, 9029]), 16384)
    expected = outcomes(hold)
    models = []
    report = {}
    predictions = []
    errors, original = [], []
    def choices(y):
        return dict(zip(ACTIONS, np.bincount(y, minlength=len(ACTIONS)).tolist()))

    for i, (role, value) in enumerate(profiles.items()):
        # Keep the original role index for initialization so looking at a
        # single card agrees exactly with fitting the complete roster.
        if args.inspect and args.inspect != role:
            continue
        weights = fit(np.random.default_rng(args.seed+i+1), examples, train @ value, records[role])
        models.append(weights)
        actions = values(hold, weights).argmax(axis=1)
        predictions.append(actions)
        reward = expected @ value
        score = reward[np.arange(len(hold)), actions]
        report[role] = {
            "observations": len(records[role]),
            "mean": round(float(score.mean()), 4),
            "fixed": round(float(reward.mean(axis=0).max()), 4),
            "oracle": round(float(reward.max(axis=1).mean()), 4),
            "agreement": round(float(np.mean(actions==reward.argmax(axis=1))), 4),
            "choices": choices(actions),
        }
        if args.inspect:
            report[role]["bonded"] = choices(actions[hold[:, 14] == 100])
            report[role]["bonded_under_threat"] = choices(actions[(hold[:, 14] == 100) & (hold[:, 15] > 0)])
        if field[role]:
            # A recorded interaction only observes one of the possible outcomes.
            # Compare the selected value to that outcome, never to imagined alternatives.
            states, targets, _ = zip(*field[role])
            diff = np.abs(values(np.array(states), weights) - targets)
            observed = diff[np.isfinite(diff)]
            errors.extend(observed)
            if args.baseline:
                diff = np.abs(values(np.array(states), baseline[i]) - targets)
                seed_error = diff[np.isfinite(diff)]
                original.extend(seed_error)
                report[role]["field_seed_mae"] = round(float(seed_error.mean()), 4)
            report[role]["field"] = len(observed)
            report[role]["field_mae"] = round(float(observed.mean()), 4)
    if args.inspect:
        print(json.dumps({"role":args.inspect, "holdout":len(hold), **report[args.inspect]}, indent=2))
        return
    nearest = min((round(float(np.mean(predictions[i]!=predictions[j])),4),a,b)
                  for i,a in enumerate(profiles) for j,b in enumerate(profiles) if j<i)
    info = {"seed":args.seed, "training":args.samples, "holdout":len(hold), "models":report,
            "closest_roles":nearest[1:], "min_disagreement":nearest[0]}
    if errors:
        info.update(field=len(errors), field_mae=round(float(np.mean(errors)), 4))
    if original:
        info["field_seed_mae"] = round(float(np.mean(original)), 4)
    (args.out or ROOT/"engine/wild_weights.inc").write_text(render(list(profiles), models))
    if args.save_baseline:
        hidden, value = zip(*models)
        np.savez(args.save_baseline, roles=list(profiles), hidden=hidden, value=value)
    print(json.dumps(info))


if __name__ == "__main__":
    main()
