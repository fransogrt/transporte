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
from urllib.parse import unquote, urlparse

import report
from common import (Blocked, OWNER, REPO, PERMANENT, branch, clean, command, gh, gh_json,
                    git, issue_number, merge_gate, project, prs, remote_sha, require_work_branch,
                    root, sha, status, verify_repo, work_branch)
from evidence import clean_record, plan_publication, publish_verification, record_path
from validation import checks

OPERATIONS = ("help", "status", "branch-start", "issue-create", "issue-start", "update",
              "commit", "review", "issue-finish", "publish", "cleanup", "recover")
SKILL = Path(__file__).resolve().parent.parent
# Clases de aprobación (política vigente): el trabajo local o recuperable se
# ejecuta plan→execute sin esperar al usuario; el push pide aprobación
# explícita; lo destructivo o permanente la pide reforzada.
REINFORCED_OPS = {"cleanup", "publish"}
PUSH_OPS = {"issue-finish"}


def approval_class(op: str) -> str:
    if op in REINFORCED_OPS:
        return "reforzada"
    if op in PUSH_OPS:
        return "explícita"
    return "directa"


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
    # Porcelain v1 presenta un traslado como "origen -> destino"; el plan
    # enumera el archivo en su ruta de destino, igual que git diff --name-only.
    changed = {line[3:].rsplit(" -> ", 1)[-1] for line in status(cwd) if len(line) > 3}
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


def issue_details(cwd: Path, number: int) -> dict:
    info = gh_json(cwd, "issue", "view", str(number), "--repo", f"{OWNER}/{REPO}",
                   "--json", "number,state,parent,blockedBy,labels,projectItems,url")
    if not isinstance(info, dict) or info.get("number") != number or not info.get("url"):
        raise Blocked("Issue relacionado no verificable")
    return info


def issue_nodes(value: object) -> list[dict]:
    if isinstance(value, dict):
        nodes = value.get("nodes")
        if not isinstance(nodes, list) or value.get("totalCount") != len(nodes):
            raise Blocked("Relaciones de issue incompletas")
    elif isinstance(value, list):
        nodes = value
    elif value is None:
        nodes = []
    else:
        raise Blocked("Relaciones de issue inválidas")
    if any(not isinstance(node, dict) for node in nodes):
        raise Blocked("Relación de issue no verificable")
    return nodes


def issue_relations(cwd: Path, number: int, parent: int | None,
                    blocked_by: list[int]) -> dict:
    if parent == number or number in blocked_by or (parent and parent in blocked_by):
        raise Blocked("Relación consigo mismo o con el padre")
    info = issue_details(cwd, number)
    if parent:
        parent_info = issue_details(cwd, parent)
        if parent_info.get("state") != "OPEN":
            raise Blocked("El padre debe estar abierto")
    existing_parent = info.get("parent")
    if existing_parent and existing_parent.get("number") != parent:
        raise Blocked("El issue ya pertenece a otro padre")
    for blocker in blocked_by:
        other = issue_details(cwd, blocker)
        if other.get("state") != "OPEN":
            raise Blocked("La dependencia debe estar abierta")
        if number in [x.get("number") for x in issue_nodes(other.get("blockedBy"))]:
            raise Blocked("Dependencia circular directa")
    return info


def linked_branches(cwd: Path, issue: int) -> list[str]:
    """Branch names linked to the issue in Development, verified against this repository."""
    listing = gh(cwd, "issue", "develop", "--list", str(issue), "--repo", f"{OWNER}/{REPO}")
    names = []
    for line in listing.splitlines():
        columns = line.split()
        if len(columns) != 2:
            continue
        url = urlparse(columns[1])
        if url.scheme == "https" and url.hostname == "github.com" and \
                unquote(url.path) == f"/{OWNER}/{REPO}/tree/{columns[0]}":
            names.append(columns[0])
    return names


def linked_branch(cwd: Path, issue: int, name: str) -> bool:
    return name in linked_branches(cwd, issue)


def label_names(items) -> list[str]:
    if not isinstance(items, list) or any(
        not isinstance(item, dict) or not isinstance(item.get("name"), str) or not item["name"]
        for item in items
    ):
        raise Blocked("Etiquetas no verificables")
    return sorted({item["name"] for item in items})


def requested_labels(cwd: Path, values) -> list[str]:
    requested = [values] if isinstance(values, str) else list(values or [])
    if len(set(requested)) != len(requested):
        raise Blocked("Etiquetas repetidas")
    if requested:
        catalog = gh_json(cwd, "label", "list", "--repo", f"{OWNER}/{REPO}",
                          "--limit", "1000", "--json", "name")
        names = label_names(catalog)
        if len(catalog) >= 1000 or not set(requested) <= set(names):
            raise Blocked("Etiqueta inexistente o listado incompleto")
    return sorted(requested)


def check_issue_branch(name: str, issue: int) -> None:
    # El nombre ya no codifica el issue; la asociación la acredita el vínculo
    # Development o el `Fixes #N` de la PR.
    require_work_branch(name)


def plan_issue_start(cwd: Path, args: argparse.Namespace, data: dict) -> None:
    issue = issue_number(args.number)
    info = gh_json(cwd, "issue", "view", str(issue), "--repo", f"{OWNER}/{REPO}",
                   "--json", "title,state,url,blockedBy")
    if info.get("state") != "OPEN":
        raise Blocked("Issue no abierto")
    if any(item.get("state") != "CLOSED" for item in issue_nodes(info.get("blockedBy"))):
        raise Blocked("Issue bloqueado por dependencias sin cerrar")
    project_option(cwd, project(cwd), "In Progress")
    refs = git(cwd, "for-each-ref", "--format=%(refname:short)", "refs/heads").splitlines()
    remote_refs = git(cwd, "ls-remote", "--heads", "origin").splitlines()
    remotes = {line.split()[1].removeprefix("refs/heads/"): line.split()[0]
               for line in remote_refs}
    linked_names = set(linked_branches(cwd, issue))
    candidates = sorted({name for name in refs + list(remotes) if name in linked_names})
    if args.branch:
        name = args.branch
    elif data["branch"] not in PERMANENT:
        name = data["branch"]
    elif len(candidates) == 1:
        name = candidates[0]
    elif candidates:
        raise Blocked("Varias ramas para el issue; indica --branch")
    else:
        name = work_branch(args.kind, args.slug or info["title"])
    check_issue_branch(name, issue)
    local_sha = git(cwd, "rev-parse", f"refs/heads/{name}") if name in refs else None
    remote_head = remotes.get(name)
    if args.branch and not (local_sha or remote_head):
        raise Blocked("--branch requiere una rama existente")
    registered = worktrees(cwd)
    # Anchor new paths to the main checkout, independent of the invoking worktree.
    main_path = Path(git(cwd, "worktree", "list", "--porcelain").splitlines()[0][9:])
    target = registered.get(name, main_path.parent / f"{REPO}-wt-{name.replace('/', '-')}")
    if name in registered:
        verify_repo(target)
        if branch(target) != name:
            raise Blocked("El worktree no corresponde a la rama")
        clean(target)
        mode = "reuse"
    elif target.exists():
        raise Blocked("Ruta de worktree ya ocupada")
    else:
        mode = "local" if local_sha else "remote" if remote_head else "create"
    linked = linked_branch(cwd, issue, name) if remote_head else False
    commands = {
        "reuse": ["Reutilizar worktree registrado"],
        "local": [f"git worktree add <ruta> {name}"],
        "remote": [f"git fetch origin refs/heads/{name}", f"git worktree add -b {name} <ruta> FETCH_HEAD"],
        "create": [f"gh issue develop {issue} --base develop --name {name} --checkout --worktree <ruta>"],
    }
    data.update(issue=issue, issueUrl=info["url"], startMode=mode,
                localBranchSha=local_sha, remoteBranchSha=remote_head, linkedBranch=linked,
                remoteSha=remote_sha(cwd, "develop"), affectedBranches=[name],
                affectedFiles=[str(target)], commands=commands[mode],
                githubEffects=(["Rama vinculada en Development"] if mode == "create" else []) +
                              ["Project: In Progress"],
                recovery="Replanificar y reutilizar rama/worktree existentes sin descartar trabajo",
                nextStep=f"En {target}: issue-finish {issue} --pr-body <descripción>")
    if mode != "create" and not linked:
        data["warnings"].append("Rama sin vínculo Development: la PR se relacionará mediante Fixes "
                                f"#{issue}; no se crea ni se acredita un vínculo nativo de rama")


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
    data["risk"] = "L2" if op in REINFORCED_OPS else "L1"
    data["approval"] = approval_class(op)
    data["preconditions"] = ["origin verificado", "HEAD y estado local revalidados antes de ejecutar"]
    if op == "issue-start":
        plan_issue_start(cwd, args, data)
    elif op == "branch-start":
        if current != "develop":
            raise Blocked("Crear worktree requiere develop en el checkout actual")
        clean(cwd)
        if not args.slug:
            raise Blocked("branch-start requiere --slug")
        name = work_branch(args.kind, args.slug)
        target = cwd.parent / f"{REPO}-wt-{name.replace('/', '-') }"
        data.update(affectedBranches=[name], affectedFiles=[str(target)],
                    commands=[f"git worktree add -b {name} <ruta> origin/develop"],
                    remoteSha=remote_sha(cwd, "develop"),
                    recovery="Relanzar; reutilizar rama y worktree si ya existen")
    elif op == "issue-create":
        if not args.title or not args.body or len(args.title) > 200:
            raise Blocked("issue-create requiere --title y --body")
        project_info = project(cwd)
        project_option(cwd, project_info, "Todo")
        labels_requested = requested_labels(cwd, args.label)
        parent = issue_number(args.parent) if args.parent else None
        blockers = [issue_number(value) for value in (args.blocked_by or [])]
        if len(blockers) != len(set(blockers)):
            raise Blocked("Dependencias repetidas")
        issues = gh_json(cwd, "issue", "list", "--repo", f"{OWNER}/{REPO}",
                         "--state", "all", "--limit", "1000", "--json", "number,title,url,body")
        if not isinstance(issues, list) or len(issues) >= 1000:
            raise Blocked("Listado de issues incompleto")
        same = [item for item in issues if item.get("title") == args.title]
        if len(same) > 1 or (same and same[0].get("body") != args.body):
            raise Blocked("Issue con título duplicado o contenido distinto")
        existing = same[0]["number"] if same else None
        if existing:
            info = issue_relations(cwd, existing, parent, blockers)
            if info.get("state") != "OPEN":
                raise Blocked("Issue existente cerrado")
        else:
            if parent and issue_details(cwd, parent).get("state") != "OPEN":
                raise Blocked("El padre debe estar abierto")
            for value in blockers:
                if issue_details(cwd, value).get("state") != "OPEN":
                    raise Blocked("La dependencia debe estar abierta")
        existing_blockers = {x.get("number") for x in issue_nodes(info.get("blockedBy"))} if existing else set()
        missing_blockers = [value for value in blockers if value not in existing_blockers]
        existing_labels = {x.get("name") for x in info.get("labels", [])} if existing else set()
        missing_labels = [value for value in labels_requested if value not in existing_labels]
        project_items = ([item for item in info.get("projectItems", [])
                          if item.get("title") == project_info.get("title")] if existing else [])
        if len(project_items) > 1:
            raise Blocked("Issue repetido en Project")
        if project_items and project_items[0].get("status", {}).get("name") not in {"Todo", "In Progress", "Done"}:
            raise Blocked("Estado actual del Project no verificable")
        project_target = None if project_items else "Todo"
        data.update(commands=["gh issue create", "gh project item-add", "gh project item-edit"],
                     githubEffects=["Crea issue si no existe", "Project: Todo"],
                     title=args.title, bodyDigest=hashlib.sha256(args.body.encode()).hexdigest(),
                     labels=labels_requested, parent=parent, blockedBy=blockers,
                     missingBlockedBy=missing_blockers, missingLabels=missing_labels,
                     existingIssue=existing, projectTarget=project_target,
                     recovery="Buscar issue existente por título exacto y completar Project")
        if parent:
            data["githubEffects"].append(f"Subissue de #{parent}")
        if blockers:
            data["githubEffects"].append(f"Bloqueado por {blockers}")
        if existing:
            data["commands"][0] = "Reutilizar issue existente"
            if project_target is None:
                data["commands"] = data["commands"][:1]
                data["githubEffects"] = ["Conserva el estado actual del Project"]
            if parent and not info.get("parent"):
                data["commands"].append("gh issue edit --parent")
            if missing_blockers:
                data["commands"].append("gh issue edit --add-blocked-by")
            if missing_labels:
                data["commands"].append("gh issue edit --add-label")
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
        check_issue_branch(current, issue)
        clean(cwd)
        labels_requested = requested_labels(cwd, args.label)
        info = gh_json(cwd, "issue", "view", str(issue), "--repo", f"{OWNER}/{REPO}",
                       "--json", "url,state")
        if info.get("state") != "OPEN":
            raise Blocked("Issue no abierto")
        existing = prs(cwd, current, "develop")
        if len(existing) > 1:
            raise Blocked("PR duplicada")
        current_labels = []
        if existing:
            links = gh_json(cwd, "pr", "view", str(existing[0]["number"]), "--repo", f"{OWNER}/{REPO}",
                            "--json", "closingIssuesReferences,labels")
            current_labels = label_names(links.get("labels"))
            if not any(item.get("url") == info["url"] for item in links.get("closingIssuesReferences", [])):
                raise Blocked("PR existente sin vínculo verificado al issue; añadir Fixes y replanificar")
        if not existing and not args.pr_body:
            raise Blocked("Crear PR requiere --pr-body con cambios, pruebas y riesgos verificados")
        if args.merge:
            merge_method_allowed(cwd, "develop", "squash")
            if not existing:
                raise Blocked("Primero debe existir la PR y completarse la revisión")
            merge_gate(cwd, existing[0]["number"], existing[0]["headRefOid"], "develop")
        missing_labels = sorted(set(labels_requested) - set(current_labels))
        data.update(issue=issue, remoteSha=remote_sha(cwd, "develop"),
                    prNumber=existing[0]["number"] if existing else None,
                    labels=labels_requested, prLabels=current_labels, missingLabels=missing_labels,
                    prHeadSha=existing[0]["headRefOid"] if existing else None,
                    commands=["git push origin HEAD", "gh pr create si no existe"],
                    githubEffects=["Publica rama de trabajo", "PR hacia develop"],
                    affectedBranches=[current, "develop"],
                    recovery="Relanzar y reutilizar la PR existente")
        if labels_requested:
            data["commands"].append("gh pr edit --add-label <faltantes>" if existing
                                    else "gh pr create incluye --label <seleccionadas>")
            data["githubEffects"].append("Labels de PR: " + ", ".join(labels_requested))
        plan_publication(cwd, args, data)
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
        check_issue_branch(name, issue)
        main_path = Path(git(cwd, "worktree", "list", "--porcelain").splitlines()[0][9:]).resolve()
        if worktrees(cwd).get(name) == main_path:
            raise Blocked("La rama ocupa el checkout principal: cambiarlo a una rama permanente "
                          "disponible antes de cleanup; no se puede eliminar como worktree")
        project_option(cwd, project(cwd), "Done")
        data.update(issue=issue, affectedBranches=[name], commands=["git branch backup/<sha> <rama>",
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
    record = None
    try:
        if op == "issue-start":
            name = data["affectedBranches"][0]
            target = Path(data["affectedFiles"][0])
            mode = data["startMode"]
            if mode == "create":
                try:
                    gh(cwd, "issue", "develop", str(data["issue"]), "--repo", f"{OWNER}/{REPO}",
                       "--base", "develop", "--name", name, "--checkout", "--worktree", str(target))
                except Blocked as exc:
                    raise Blocked("La creación pudo ser parcial; replanificar para recuperar rama y worktree",
                                  partial=True) from exc
                actions.append("rama y worktree creados")
                if not linked_branch(cwd, data["issue"], name):
                    raise Blocked("No se pudo verificar el vínculo Development")
            elif mode == "local":
                git(cwd, "worktree", "add", str(target), name)
                actions.append("worktree creado para rama local existente")
            elif mode == "remote":
                git(cwd, "fetch", "origin", f"refs/heads/{name}")
                actions.append("rama remota consultada")
                if git(cwd, "rev-parse", "FETCH_HEAD") != data["remoteBranchSha"]:
                    raise Blocked("La rama remota cambió")
                git(cwd, "worktree", "add", "-b", name, str(target), "FETCH_HEAD")
                actions.append("rama remota recuperada en worktree")
            else:
                actions.append("worktree existente reutilizado")
            if branch(target) != name:
                raise Blocked("Worktree final no corresponde a la rama")
            project_state(cwd, data["issueUrl"], "In Progress")
            actions.append("Project actualizado")
        elif op == "branch-start":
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
        elif op == "issue-create":
            if data["existingIssue"]:
                issue = issue_details(cwd, data["existingIssue"])
                if data["parent"] and not issue.get("parent"):
                    gh(cwd, "issue", "edit", str(data["existingIssue"]), "--repo", f"{OWNER}/{REPO}",
                       "--parent", str(data["parent"]))
                    actions.append("subissue relacionado")
                for blocker in data["missingBlockedBy"]:
                    gh(cwd, "issue", "edit", str(data["existingIssue"]), "--repo", f"{OWNER}/{REPO}",
                       "--add-blocked-by", str(blocker))
                    actions.append(f"dependencia #{blocker} relacionada")
                for label in data["missingLabels"]:
                    gh(cwd, "issue", "edit", str(data["existingIssue"]), "--repo", f"{OWNER}/{REPO}",
                       "--add-label", label)
                    actions.append(f"etiqueta {label} añadida")
            else:
                call = ["issue", "create", "--repo", f"{OWNER}/{REPO}", "--title", args.title, "--body", args.body]
                for label in data["labels"]:
                    call.extend(["--label", label])
                if data["parent"]:
                    call.extend(["--parent", str(data["parent"])])
                for blocker in data["blockedBy"]:
                    call.extend(["--blocked-by", str(blocker)])
                try:
                    url = gh(cwd, *call)
                except Blocked as exc:
                    raise Blocked("gh issue create pudo crear el issue antes del fallo: "
                                  "buscarlo por título y contenido antes de reintentar",
                                  partial=True) from exc
                issue = {"url": url}
                actions.append("issue creado")
            if data["projectTarget"]:
                project_state(cwd, issue["url"], data["projectTarget"])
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
            try:
                record = clean_record(cwd, "commit", data["affectedFiles"], validation_results)
                if record:
                    actions.append("resultados de commit conservados para el SHA")
                else:
                    data["warnings"].append("Quedan cambios sin commit: los resultados no se atribuyen al SHA "
                                            "y no se reutilizarán al publicar")
            except Blocked as exc:
                data["warnings"].append(f"{exc}; no se reutilizarán al publicar")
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
                if number != data.get("prNumber"):
                    raise Blocked("PR cambió después del plan; replanificar")
                if data.get("missingLabels"):
                    call = ["pr", "edit", str(number), "--repo", f"{OWNER}/{REPO}"]
                    for label in data["missingLabels"]:
                        call.extend(["--add-label", label])
                    gh(cwd, *call)
                    actions.append("labels de PR añadidas")
            else:
                if data.get("prNumber") is not None:
                    raise Blocked("PR aprobada ya no está abierta; replanificar")
                body = f"{args.pr_body.strip()}\n\nFixes #{data['issue']}\n"
                call = ["pr", "create", "--repo", f"{OWNER}/{REPO}", "--head", name,
                        "--base", "develop", "--title", name.replace("/", ": ", 1), "--body", body]
                for label in data.get("labels", []):
                    call.extend(["--label", label])
                gh(cwd, *call)
                actions.append("PR creada")
                current_prs = prs(cwd, name, "develop")
                if len(current_prs) != 1:
                    raise Blocked("PR creada pero no verificable")
                number = current_prs[0]["number"]
            links = gh_json(cwd, "pr", "view", str(number), "--repo", f"{OWNER}/{REPO}",
                            "--json", "closingIssuesReferences,labels")
            issue_url = f"https://github.com/{OWNER}/{REPO}/issues/{data['issue']}"
            if not any(item.get("url") == issue_url for item in links.get("closingIssuesReferences", [])):
                raise Blocked("Vínculo de la PR al issue no verificable")
            expected_labels = set(data.get("prLabels", [])) | set(data.get("labels", []))
            if not expected_labels <= set(label_names(links.get("labels"))):
                raise Blocked("Labels de PR no verificadas; replanificar para completar las pendientes")
            validation_results.append({"name": "pr-labels", "status": "PASS"})
            data["nextStep"] = f"review {number}"
            publish_verification(cwd, args, number, data["issue"], current_prs[0].get("headRefOid"),
                                 actions, validation_results, data["warnings"])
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
            links = gh_json(cwd, "pr", "view", str(merged[0]["number"]), "--repo", f"{OWNER}/{REPO}",
                            "--json", "closingIssuesReferences")
            issue_url = f"https://github.com/{OWNER}/{REPO}/issues/{issue_number(args.number)}"
            if not any(item.get("url") == issue_url for item in links.get("closingIssuesReferences", [])):
                raise Blocked("PR integrada sin vínculo verificable al issue")
            branch_sha = git(cwd, "rev-parse", name)
            if merged[0]["headRefOid"] != branch_sha:
                raise Blocked("Rama contiene trabajo posterior al merge")
            git(cwd, "merge-base", "--is-ancestor", merged[0]["mergeCommit"]["oid"], "origin/develop")
            issue_info = gh_json(cwd, "issue", "view", args.number, "--repo", f"{OWNER}/{REPO}",
                                 "--json", "url,state,subIssues")
            if any(item.get("state") != "CLOSED" for item in issue_nodes(issue_info.get("subIssues"))):
                raise Blocked("Quedan subissues abiertos; no marcar el padre Done")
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
    output["warnings"] = data.get("warnings", [])
    if op == "commit" and record:
        output["evidence"] = {"sha": record["sha"], "path": report.display(record_path(cwd, record["sha"]))}
    return output


def make_parser() -> argparse.ArgumentParser:
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("operation", choices=OPERATIONS)
    p.add_argument("number", nargs="?")
    p.add_argument("--title")
    p.add_argument("--body")
    p.add_argument("--label", action="append")
    p.add_argument("--parent")
    p.add_argument("--blocked-by", action="append")
    p.add_argument("--pr-body")
    p.add_argument("--captura-antes", action="append", help="Imagen del estado previo; repetible")
    p.add_argument("--captura-despues", action="append", help="Imagen del estado resultante; repetible")
    p.add_argument("--sin-capturas", help="Motivo por el que no hay capturas del cambio")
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
