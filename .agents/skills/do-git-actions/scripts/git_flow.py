#!/usr/bin/env python3
"""Transportes Levante: plan first, then execute an approved Git operation."""
from __future__ import annotations

import argparse
import hashlib
import json
import re
import shutil
import sys
from pathlib import Path

from common import (Blocked, OWNER, REPO, PERMANENT, branch, clean, command, gh, gh_json,
                    git, issue_number, merge_gate, project, prs, remote_sha, require_work_branch,
                    root, sha, status, verify_repo, work_branch)
from validation import checks

OPERATIONS = ("help", "status", "branch-start", "issue-create", "issue-start", "update",
              "commit", "review", "issue-finish", "publish", "cleanup", "recover")
SKILL = Path(__file__).resolve().parent.parent


def result(op: str, cwd: Path | None, state: str, **details) -> dict:
    data = {"operation": op, "status": state, "repository": f"{OWNER}/{REPO}" if cwd else None,
            "branch": branch(cwd) if cwd else None, "sha": sha(cwd) if cwd else None,
            "actions": [], "validations": [], "errors": [], "warnings": [], "backups": [],
            "nextStep": None}
    data.update(details)
    return data


def digest(plan: dict) -> str:
    material = {k: v for k, v in plan.items() if k != "approvalId"}
    return hashlib.sha256(json.dumps(material, sort_keys=True, ensure_ascii=False).encode()).hexdigest()[:20]


def commit_plan(cwd: Path, path: str | None) -> list[dict]:
    if not path:
        raise Blocked("commit requiere --commit-plan JSON")
    try:
        data = json.loads(Path(path).read_text(encoding="utf-8"))
    except (OSError, ValueError) as exc:
        raise Blocked("Plan de commit ilegible") from exc
    commits = data.get("commits")
    if not isinstance(commits, list) or not commits:
        raise Blocked("Plan sin commits")
    changed = {line[3:] for line in status(cwd) if len(line) > 3}
    if not changed:
        raise Blocked("No hay cambios para commit")
    seen = set()
    for item in commits:
        if not isinstance(item, dict) or not isinstance(item.get("message"), str) or not re.fullmatch(
            r"(?:feat|fix|refactor|chore|docs|test|ci|build)(?:\([a-z0-9-]+\))?: .{3,72}", item["message"]):
            raise Blocked("Mensaje Conventional Commits inválido")
        files = item.get("files")
        if not isinstance(files, list) or not files:
            raise Blocked("Commit sin archivos")
        for file in files:
            if not isinstance(file, str) or file.startswith("/") or ".." in Path(file).parts or file in seen or file not in changed:
                raise Blocked("Ruta inexistente, duplicada o ajena al diff")
            if re.search(r"(^|/)(\.env(?:\.|$)|\.aws/|credentials|secrets)|\.(pem|key|p12)$", file, re.I):
                raise Blocked("Archivo sensible en el plan")
            if re.search(r"(^|/)(node_modules|target|dist|build|coverage)/|\.(class|pyc)$", file):
                raise Blocked("Artefacto generado en el plan")
            seen.add(file)
    return commits


def scan_staged(cwd: Path) -> None:
    git(cwd, "diff", "--cached", "--check")
    if shutil.which("gitleaks"):
        command(["gitleaks", "git", "--staged", "--no-banner", "--exit-code", "1"], cwd)
    # Inspect added lines only. Variable names and ${PLACEHOLDER} alone are not credentials.
    patch = git(cwd, "diff", "--cached", "--unified=0", "--no-ext-diff")
    for line in patch.splitlines():
        if not line.startswith("+") or line.startswith("+++"):
            continue
        content = line[1:]
        if re.search(r"-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----", content):
            raise Blocked("Clave privada detectada")
        match = re.search(r"(?i)(?:api[_-]?key|password|passwd|secret|token)\s*[:=]\s*['\"]?([^'\"\s,;]+)", content)
        if match and len(match.group(1)) >= 24 and not re.fullmatch(r"\$\{[^}]+\}|\$[A-Z_]+|<[^>]+>|(?:example|placeholder|changeme|dummy|test).*", match.group(1), re.I):
            raise Blocked("Posible credencial real en cambios preparados")


def project_state(cwd: Path, issue_url: str, state: str) -> None:
    info = project(cwd)
    number = str(info["number"])
    field, option = project_option(cwd, info, state)
    items = gh_json(cwd, "project", "item-list", number, "--owner", OWNER, "--format", "json", "--limit", "1000")
    matches = [x for x in items.get("items", []) if x.get("content", {}).get("url") == issue_url]
    if len(matches) > 1:
        raise Blocked("Issue duplicado en Project")
    if matches:
        item = matches[0]
    else:
        item = gh_json(cwd, "project", "item-add", number, "--owner", OWNER,
                       "--url", issue_url, "--format", "json")
    project_id = info.get("id")
    if not project_id or not item.get("id") or not field.get("id") or not option.get("id"):
        raise Blocked("IDs de Project no verificables")
    gh(cwd, "project", "item-edit", "--id", item["id"], "--project-id", project_id,
       "--field-id", field["id"], "--single-select-option-id", option["id"])


def project_option(cwd: Path, info: dict, state: str) -> tuple[dict, dict]:
    fields = gh_json(cwd, "project", "field-list", str(info["number"]), "--owner", OWNER, "--format", "json")
    status_fields = [f for f in fields.get("fields", []) if f.get("name") == "Status"]
    if len(status_fields) != 1:
        raise Blocked("Campo Status del Project no verificable")
    field = status_fields[0]
    options = [x for x in field.get("options", []) if x.get("name") == state]
    if len(options) != 1:
        raise Blocked(f"Estado {state} no existe en el Project")
    if not info.get("id") or not field.get("id") or not options[0].get("id"):
        raise Blocked("IDs de Project no verificables")
    return field, options[0]


def merge_method_allowed(cwd: Path, base: str, method: str) -> None:
    rules = gh_json(cwd, "api", f"repos/{OWNER}/{REPO}/rules/branches/{base}")
    if not isinstance(rules, list):
        raise Blocked("Reglas activas de la rama no verificables")
    for rule in rules:
        kind = rule.get("type")
        if kind in {"required_linear_history", "merge_queue"} and method == "merge":
            raise Blocked("Ruleset incompatible con merge commit y ascendencia")
        if kind == "pull_request":
            methods = rule.get("parameters", {}).get("allowed_merge_methods")
            if not isinstance(methods, list) or method not in methods:
                raise Blocked(f"Ruleset no permite {method}")


def plan(op: str, cwd: Path, args: argparse.Namespace) -> dict:
    current = branch(cwd)
    data = result(op, cwd, "PENDING", risk="L0", preconditions=[], commands=[],
                  affectedBranches=[], affectedFiles=[], githubEffects=[], recovery="Sin cambios")
    if op == "help":
        data.update(status="PASS", actions=list(OPERATIONS))
        return data
    if op == "status":
        details = {"worktree": status(cwd), "worktrees": git(cwd, "worktree", "list", "--porcelain"),
                   "reflog": git(cwd, "reflog", "-8", "--format=%h %gs")}
        try:
            details["github"] = gh_json(cwd, "repo", "view", f"{OWNER}/{REPO}",
                                        "--json", "name,defaultBranchRef,viewerPermission")
            details["pullRequests"] = prs(cwd, current, "develop") if current not in PERMANENT else []
            details["recentActions"] = gh_json(cwd, "run", "list", "--repo", f"{OWNER}/{REPO}",
                                                 "--limit", "5", "--json", "databaseId,workflowName,status,conclusion,headSha")
        except Blocked:
            details["github"] = None
            data["warnings"].append("GitHub no verificable")
        data.update(status="PASS", details=details)
        return data
    if op == "review":
        number = issue_number(args.number)
        pr = gh_json(cwd, "pr", "view", str(number), "--repo", f"{OWNER}/{REPO}",
                     "--json", "headRefOid,baseRefName")
        data["details"] = merge_gate(cwd, number, pr["headRefOid"], pr["baseRefName"])
        data["status"] = "PASS"
        return data
    data["risk"] = "L2" if op in {"cleanup", "publish"} else "L1"
    data["preconditions"] = ["origin verificado", "HEAD y estado local revalidados antes de ejecutar"]
    if op in {"branch-start", "issue-start"}:
        if current != "develop":
            raise Blocked("Crear worktree requiere develop en el checkout actual")
        clean(cwd)
        if op == "issue-start":
            issue = issue_number(args.number)
            info = gh_json(cwd, "issue", "view", str(issue), "--repo", f"{OWNER}/{REPO}", "--json", "title,state,url")
            if info.get("state") != "OPEN":
                raise Blocked("Issue no abierto")
            title = args.slug or info["title"]
            data["issueUrl"] = info["url"]
            project_option(cwd, project(cwd), "In Progress")
        else:
            if not args.slug:
                raise Blocked("branch-start requiere --slug")
            issue = None
            title = args.slug
        name = work_branch(args.kind, title, issue)
        if issue:
            refs = git(cwd, "for-each-ref", "--format=%(refname:short)", "refs/heads", "refs/remotes/origin").splitlines()
            duplicates = [ref for ref in refs if re.search(rf"^(?:origin/)?(?:feature|fix|refactor|chore)/{issue}-", ref)
                          and ref.removeprefix("origin/") != name]
            if duplicates:
                raise Blocked("Ya existe otra rama para este issue")
        target = cwd.parent / f"{REPO}-wt-{name.replace('/', '-') }"
        data.update(affectedBranches=[name], affectedFiles=[str(target)],
                    commands=[f"git worktree add -b {name} <ruta> origin/develop"],
                    remoteSha=remote_sha(cwd, "develop"),
                    recovery="Relanzar; reutilizar rama y worktree si ya existen")
        if op == "issue-start":
            data["githubEffects"] = ["Project: In Progress"]
    elif op == "issue-create":
        if not args.title or not args.body or len(args.title) > 200:
            raise Blocked("issue-create requiere --title y --body")
        project_option(cwd, project(cwd), "Todo")
        if args.label:
            labels = gh_json(cwd, "label", "list", "--repo", f"{OWNER}/{REPO}", "--limit", "1000", "--json", "name")
            if args.label not in {label.get("name") for label in labels}:
                raise Blocked("La etiqueta indicada no existe")
        data.update(commands=["gh issue create", "gh project item-add", "gh project item-edit"],
                    githubEffects=["Crea issue si no existe", "Project: Todo"],
                    title=args.title, bodyDigest=hashlib.sha256(args.body.encode()).hexdigest(),
                    label=args.label,
                    recovery="Buscar issue existente por título exacto y completar Project")
    elif op == "update":
        require_work_branch(current)
        clean(cwd)
        data.update(commands=["git fetch origin develop", "git merge --no-edit origin/develop"],
                    affectedBranches=[current], remoteSha=remote_sha(cwd, "develop"),
                    recovery="Conservar el conflicto y resolverlo sin reset ni stash")
    elif op == "commit":
        require_work_branch(current)
        commits = commit_plan(cwd, args.commit_plan)
        data.update(commands=["git add -- <archivos validados>", "git commit -m <mensaje validado>"],
                    affectedFiles=[f for c in commits for f in c["files"]],
                    commitPlan=commits, recovery="Conservar commits ya creados y replanificar cambios restantes")
    elif op == "issue-finish":
        issue = issue_number(args.number)
        require_work_branch(current)
        existing = prs(cwd, current, "develop")
        if len(existing) > 1:
            raise Blocked("PR duplicada")
        if not existing and not args.pr_body:
            raise Blocked("Crear PR requiere --pr-body con cambios, pruebas y riesgos verificados")
        if args.merge:
            merge_method_allowed(cwd, "develop", "squash")
            if not existing:
                raise Blocked("Primero debe existir la PR y completarse la revisión")
            merge_gate(cwd, existing[0]["number"], existing[0]["headRefOid"], "develop")
        data.update(issue=issue, remoteSha=remote_sha(cwd, "develop"),
                    prHeadSha=existing[0]["headRefOid"] if existing else None,
                    commands=["git push origin HEAD", "gh pr create si no existe"],
                    githubEffects=["Publica rama de trabajo", "PR hacia develop"],
                    affectedBranches=[current, "develop"],
                    recovery="Relanzar y reutilizar la PR existente")
        data["prBodyDigest"] = hashlib.sha256((args.pr_body or "").encode()).hexdigest()
        if args.merge:
            data["commands"].append("gh pr merge --squash tras gates")
    elif op == "publish":
        if current not in PERMANENT:
            raise Blocked("publish requiere una rama permanente")
        settings = gh_json(cwd, "repo", "view", f"{OWNER}/{REPO}", "--json", "mergeCommitAllowed,viewerPermission")
        rule_data = gh_json(cwd, "api", f"repos/{OWNER}/{REPO}/rulesets")
        if not settings.get("mergeCommitAllowed") or not isinstance(rule_data, list):
            raise Blocked("Merge commit o rulesets no verificables")
        source, base = ("develop", "release") if args.phase == "release" else ("release", "main")
        merge_method_allowed(cwd, base, "merge")
        existing = prs(cwd, source, base)
        if len(existing) > 1:
            raise Blocked("PR de promoción duplicada")
        if not existing and not args.release_body:
            raise Blocked("La PR de promoción requiere --release-body verificado")
        data.update(source=source, base=base, sourceSha=remote_sha(cwd, source),
                    baseSha=remote_sha(cwd, base), prNumber=existing[0]["number"] if existing else None,
                    releaseBodyDigest=hashlib.sha256((args.release_body or "").encode()).hexdigest(),
                    commands=["gh pr create si no existe", "gh pr merge --merge tras gates"],
                    affectedBranches=[source, base], githubEffects=[f"Promociona {source} a {base}"],
                    recovery="Fases independientes; relanzar y reutilizar PR")
    elif op == "cleanup":
        issue = issue_number(args.number)
        if current != "develop":
            raise Blocked("cleanup debe ejecutarse desde el worktree de develop")
        name = args.branch or current
        require_work_branch(name)
        if not name.split("/", 1)[1].startswith(f"{issue}-"):
            raise Blocked("Rama ajena al issue")
        project_option(cwd, project(cwd), "Done")
        data.update(affectedBranches=[name], commands=["git branch backup/<sha> <rama>",
                    "git push origin --delete <rama> si el remoto coincide", "git worktree remove <ruta limpia>",
                    "git branch -D <rama verificada>"],
                    recovery="La referencia backup conserva el commit")
        data["remoteSha"] = remote_sha(cwd, "develop")
        remote_branch = git(cwd, "ls-remote", "--heads", "origin", name)
        data["remoteBranchSha"] = remote_branch.split()[0] if remote_branch else None
    elif op == "recover":
        if not args.recovery_sha or not re.fullmatch(r"[0-9a-f]{7,40}", args.recovery_sha):
            raise Blocked("recover requiere --recovery-sha")
        git(cwd, "cat-file", "-e", f"{args.recovery_sha}^{{commit}}")
        data.update(commands=["git branch rescue/<sha> <sha>"], recovery="La rama actual queda intacta",
                    recoverySha=args.recovery_sha)
    else:
        raise Blocked("Operación desconocida")
    data["approvalId"] = digest(data)
    return data


def exists_ref(cwd: Path, ref: str) -> bool:
    try:
        git(cwd, "show-ref", "--verify", "--quiet", ref)
        return True
    except Blocked:
        return False


def worktrees(cwd: Path) -> dict[str, Path]:
    found = {}
    path = None
    for line in git(cwd, "worktree", "list", "--porcelain").splitlines():
        if line.startswith("worktree "):
            path = Path(line[9:]).resolve()
        elif line.startswith("branch refs/heads/") and path:
            found[line[len("branch refs/heads/"):]] = path
    return found


def execute(data: dict, cwd: Path, args: argparse.Namespace) -> dict:
    op = data["operation"]
    if data["sha"] != sha(cwd) or data["branch"] != branch(cwd):
        raise Blocked("HEAD o rama cambió después del plan")
    # Rebuild the plan immediately before the first mutation. This checks worktree,
    # remote SHAs, PR head and server policy again.
    fresh = plan(op, cwd, args)
    if fresh.get("approvalId") != data.get("approvalId"):
        raise Blocked("Precondiciones cambiaron; solicita un plan nuevo")
    actions = []
    backups = []
    validation_results = []
    try:
        if op in {"branch-start", "issue-start"}:
            name = data["affectedBranches"][0]
            target = Path(data["affectedFiles"][0])
            existing = worktrees(cwd)
            if name in existing:
                if existing[name] != target:
                    raise Blocked("Rama existente en otro worktree")
            elif target.exists():
                raise Blocked("Ruta de worktree ya ocupada")
            elif exists_ref(cwd, f"refs/heads/{name}"):
                git(cwd, "worktree", "add", str(target), name)
                actions.append("worktree existente completado")
            else:
                if remote_sha(cwd, "develop") != data["remoteSha"]:
                    raise Blocked("develop remoto cambió")
                git(cwd, "fetch", "origin", "develop")
                actions.append("develop consultado")
                git(cwd, "worktree", "add", "-b", name, str(target), "origin/develop")
                actions.append("rama y worktree creados")
            if op == "issue-start":
                project_state(cwd, data["issueUrl"], "In Progress")
                actions.append("Project actualizado")
        elif op == "issue-create":
            issues = gh_json(cwd, "issue", "list", "--repo", f"{OWNER}/{REPO}",
                             "--state", "all", "--limit", "1000", "--json", "number,title,url,body")
            if len(issues) >= 1000:
                raise Blocked("Listado de issues incompleto; no se puede descartar duplicado")
            same = [item for item in issues if item.get("title") == args.title]
            if len(same) > 1:
                raise Blocked("Varios issues con el mismo título")
            if same:
                issue = same[0]
                if issue.get("body") != args.body:
                    raise Blocked("Issue con el mismo título y otro contenido")
            else:
                call = ["issue", "create", "--repo", f"{OWNER}/{REPO}", "--title", args.title, "--body", args.body]
                if args.label:
                    call.extend(["--label", args.label])
                url = gh(cwd, *call)
                issue = {"url": url}
                actions.append("issue creado")
            project_state(cwd, issue["url"], "Todo")
            actions.append("Project actualizado")
        elif op == "update":
            if remote_sha(cwd, "develop") != data["remoteSha"]:
                raise Blocked("develop remoto cambió")
            git(cwd, "fetch", "origin", "develop")
            actions.append("develop consultado")
            git(cwd, "merge", "--no-edit", "origin/develop")
            actions.append("develop integrado")
        elif op == "commit":
            staged = set(git(cwd, "diff", "--cached", "--name-only").splitlines())
            if staged and staged != set(data["commitPlan"][0]["files"]):
                raise Blocked("Índice preparado no coincide con primer commit")
            for item in data["commitPlan"]:
                git(cwd, "add", "--", *item["files"])
                actions.append("archivos preparados para commit")
                scan_staged(cwd)
                if not validation_results:
                    validation_results = checks(cwd, data["affectedFiles"])
                    failed = any(item["status"] == "FAIL" for item in validation_results)
                    pending = any(item["status"] == "PENDING" for item in validation_results)
                    if failed or pending:
                        return result(op, cwd, "FAIL" if failed else "BLOCKED", actions=actions,
                                      validations=validation_results,
                                      errors=["Validaciones fallidas o pendientes; no se creó commit"])
                git(cwd, "commit", "-m", item["message"])
                actions.append(f"commit {sha(cwd)}")
        elif op == "issue-finish":
            name = data["branch"]
            if status(cwd):
                raise Blocked("Cambios locales pendientes")
            if remote_sha(cwd, "develop") != data["remoteSha"]:
                raise Blocked("develop remoto cambió")
            git(cwd, "push", "origin", "HEAD")
            actions.append("rama publicada")
            current_prs = prs(cwd, name, "develop")
            if len(current_prs) > 1:
                raise Blocked("PR duplicada")
            if current_prs:
                number = current_prs[0]["number"]
            else:
                body = f"{args.pr_body.strip()}\n\nRefs #{data['issue']}\n"
                gh(cwd, "pr", "create", "--repo", f"{OWNER}/{REPO}", "--head", name,
                   "--base", "develop", "--title", name.replace("/", ": ", 1), "--body", body)
                actions.append("PR creada")
                current_prs = prs(cwd, name, "develop")
                if len(current_prs) != 1:
                    raise Blocked("PR creada pero no verificable")
                number = current_prs[0]["number"]
            data["nextStep"] = f"review {number}"
            if args.merge:
                merge_gate(cwd, number, sha(cwd), "develop")
                gh(cwd, "pr", "merge", str(number), "--repo", f"{OWNER}/{REPO}", "--squash")
                actions.append("PR integrada con squash")
                data["nextStep"] = f"cleanup {data['issue']} --branch {name}"
        elif op == "publish":
            source, base = data["source"], data["base"]
            if remote_sha(cwd, source) != data["sourceSha"] or remote_sha(cwd, base) != data["baseSha"]:
                raise Blocked("Una rama permanente cambió")
            current_prs = prs(cwd, source, base)
            if len(current_prs) > 1:
                raise Blocked("PR de promoción duplicada")
            if not current_prs:
                gh(cwd, "pr", "create", "--repo", f"{OWNER}/{REPO}", "--head", source,
                   "--base", base, "--title", f"Promote {source} to {base}",
                   "--body", args.release_body)
                actions.append("PR de promoción creada")
                current_prs = prs(cwd, source, base)
            if len(current_prs) != 1:
                raise Blocked("PR de promoción no verificable")
            number = current_prs[0]["number"]
            merge_gate(cwd, number, remote_sha(cwd, source), base)
            gh(cwd, "pr", "merge", str(number), "--repo", f"{OWNER}/{REPO}", "--merge")
            actions.append("PR de promoción integrada")
            data["nextStep"] = "publish --phase main" if base == "release" else "Verificar despliegue"
        elif op == "cleanup":
            name = data["affectedBranches"][0]
            if remote_sha(cwd, "develop") != data["remoteSha"]:
                raise Blocked("develop remoto cambió")
            git(cwd, "fetch", "origin", "develop")
            actions.append("develop consultado")
            merged = gh_json(cwd, "pr", "list", "--repo", f"{OWNER}/{REPO}", "--head", name,
                             "--base", "develop", "--state", "merged", "--json", "headRefOid,mergeCommit,number")
            if len(merged) != 1 or not merged[0].get("mergeCommit", {}).get("oid"):
                raise Blocked("Integración por PR no verificable")
            branch_sha = git(cwd, "rev-parse", name)
            if merged[0]["headRefOid"] != branch_sha:
                raise Blocked("Rama contiene trabajo posterior al merge")
            git(cwd, "merge-base", "--is-ancestor", merged[0]["mergeCommit"]["oid"], "origin/develop")
            issue_info = gh_json(cwd, "issue", "view", args.number, "--repo", f"{OWNER}/{REPO}", "--json", "url,state")
            linked = worktrees(cwd).get(name)
            if linked:
                if status(linked, ignored=True):
                    raise Blocked("Worktree con archivos tracked, untracked o ignorados")
            current_remote = git(cwd, "ls-remote", "--heads", "origin", name)
            current_remote_sha = current_remote.split()[0] if current_remote else None
            if current_remote_sha != data["remoteBranchSha"]:
                raise Blocked("La rama remota cambió")
            if current_remote_sha and current_remote_sha != branch_sha:
                raise Blocked("La rama remota contiene trabajo distinto")
            backup = f"backup/{name.replace('/', '-')}-{branch_sha[:12]}"
            if not exists_ref(cwd, f"refs/heads/{backup}"):
                git(cwd, "branch", backup, name)
                actions.append("referencia de respaldo creada")
            backups.append(backup)
            project_state(cwd, issue_info["url"], "Done")
            actions.append("Project marcado Done tras verificar integración")
            if issue_info.get("state") == "OPEN":
                gh(cwd, "issue", "close", args.number, "--repo", f"{OWNER}/{REPO}")
                actions.append("issue cerrado")
            if current_remote_sha:
                if current_remote_sha != branch_sha:
                    raise Blocked("La rama remota contiene trabajo distinto")
                git(cwd, "push", "origin", "--delete", name)
                actions.append("rama remota integrada eliminada")
            if linked:
                git(cwd, "worktree", "remove", str(linked))
                actions.append("worktree limpio eliminado")
            git(cwd, "branch", "-D", name)
            actions.append("rama integrada eliminada")
        elif op == "recover":
            name = f"rescue/{args.recovery_sha[:12]}"
            if exists_ref(cwd, f"refs/heads/{name}"):
                if git(cwd, "rev-parse", name) != git(cwd, "rev-parse", args.recovery_sha):
                    raise Blocked("La rama rescue existe con otro commit")
            else:
                git(cwd, "branch", name, args.recovery_sha)
                actions.append("rama de rescate creada")
            data["nextStep"] = f"Inspeccionar {name}"
        else:
            raise Blocked("Operación no ejecutable")
    except Blocked as exc:
        if actions:
            raise Blocked(f"Fallo parcial tras: {', '.join(actions)}. Backups: {', '.join(backups) or 'ninguno'}. {exc}", partial=True) from exc
        raise
    output = result(op, cwd, "PASS", actions=actions, backups=backups,
                    validations=validation_results + [{"name": "postcondition", "status": "PASS"}] +
                                ([{"name": "gitleaks", "status": "PASS" if shutil.which("gitleaks") else "NOT_CONFIGURED"}]
                                 if op == "commit" else []),
                    nextStep=data.get("nextStep"))
    return output


def make_parser() -> argparse.ArgumentParser:
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("operation", choices=OPERATIONS)
    p.add_argument("number", nargs="?")
    p.add_argument("--title")
    p.add_argument("--body")
    p.add_argument("--label")
    p.add_argument("--pr-body")
    p.add_argument("--release-body")
    p.add_argument("--merge", action="store_true", help="Integrar una PR de issue ya aprobada")
    p.add_argument("--kind", choices=["feature", "fix", "refactor", "chore"], default="feature")
    p.add_argument("--slug")
    p.add_argument("--commit-plan")
    p.add_argument("--phase", choices=["release", "main"], default="release")
    p.add_argument("--branch")
    p.add_argument("--recovery-sha")
    p.add_argument("--execute", action="store_true")
    p.add_argument("--approve")
    return p


def main(argv: list[str] | None = None) -> int:
    args = make_parser().parse_args(argv)
    cwd = None
    try:
        cwd = root(Path.cwd())
        verify_repo(cwd)
        data = plan(args.operation, cwd, args)
        if args.execute:
            if not args.approve or args.approve != data.get("approvalId"):
                raise Blocked("Aprobación ausente o plan obsoleto")
            data = execute(data, cwd, args)
        print(json.dumps(data, ensure_ascii=False, sort_keys=True))
        return {"PASS": 0, "PENDING": 0, "FAIL": 3, "BLOCKED": 2, "PARTIAL": 4}.get(data["status"], 3)
    except Blocked as exc:
        state = "PARTIAL" if exc.partial else "BLOCKED"
        try:
            data = result(args.operation, cwd, state, errors=[str(exc)])
        except Blocked:
            data = result(args.operation, None, state, errors=[str(exc)])
        print(json.dumps(data, ensure_ascii=False, sort_keys=True))
        return 4 if exc.partial else 2


if __name__ == "__main__":
    sys.exit(main())
