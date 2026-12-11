# 落地模式（GitHub Actions）

下面的片段是骨架。第三方 Action 在落地时要换成 commit SHA 并加上版本注释（`uses: actions/checkout@<sha> # v5`），这里为了易读只写了大版本号。

## 汇总门禁

分支保护里只设这一个必选检查。以后新增 job 时，同时加进 `needs` 和下面的判定表达式。

```yaml
  ci-ok:
    name: CI OK
    if: always()
    needs: [changes, lint, test, build]
    runs-on: ubuntu-latest
    steps:
      - env:
          NEEDS: ${{ toJSON(needs) }}
        run: |
          echo "$NEEDS" | jq -r 'to_entries[] | "\(.key): \(.value.result)"'
          # 只有被改动检测主动跳过的 job 可以是 skipped；其余必须 success
          echo "$NEEDS" | jq -e '
            .changes.result == "success" and .lint.result == "success" and .test.result == "success"
            and (.build.result == "success" or .build.result == "skipped")' >/dev/null
```

## 改动检测（job 级，避开 S7）

```yaml
  changes:
    runs-on: ubuntu-latest
    outputs:
      code: ${{ steps.d.outputs.code }}
    steps:
      - if: github.event_name == 'pull_request'
        uses: actions/checkout@v5
        with: { fetch-depth: 0, persist-credentials: false }
      - id: d
        env:
          EVENT: ${{ github.event_name }}
          BASE: ${{ github.event.pull_request.base.sha }}
          HEAD: ${{ github.event.pull_request.head.sha }}
        run: |
          # 非 PR 事件一律全量
          if [ "$EVENT" != pull_request ]; then echo code=true >> "$GITHUB_OUTPUT"; exit 0; fi
          if git diff --name-only "$BASE...$HEAD" | grep -qvE '^(docs/|.*\.md$)'; then
            echo code=true >> "$GITHUB_OUTPUT"; else echo code=false >> "$GITHUB_OUTPUT"; fi
  build:
    needs: [changes]
    if: needs.changes.outputs.code == 'true'
```

## 并发设置

```yaml
# CI：PR 上新的推送取消旧运行；main 上的运行不取消
concurrency:
  group: ${{ github.workflow }}-${{ github.event.pull_request.number || github.ref }}
  cancel-in-progress: ${{ github.event_name == 'pull_request' }}

# 发版：按版本号分组，永不取消（S8、S13）
concurrency:
  group: release-${{ inputs.tag }}
  cancel-in-progress: false
```

## 工具版本单一来源

```makefile
GOLANGCI_LINT_VERSION := v2.x.y
ci-env:   ## CI 用 `make -s ci-env >> "$GITHUB_ENV"` 读取
	@echo "GOLANGCI_LINT_VERSION=$(GOLANGCI_LINT_VERSION)"
```

如果多个 workflow 都要做「装语言、读版本、配缓存」，就抽成一个 composite action（`.github/actions/setup/action.yml`）。整个 job 都要复用时（比如发版），用可复用工作流（`on: workflow_call`）。

## 合并队列支持

```yaml
on:
  pull_request:
  merge_group:      # 开启合并队列后，必选检查要在 merge_group 事件上也能上报结果
```

改动检测在 `merge_group` 事件里要按「非 PR 事件一律全量」处理。

## release-please：SemVer，1.0 之前降一级（D2a）

```json
{
  "release-type": "go",
  "versioning": "default",
  "bump-minor-pre-major": true,
  "bump-patch-for-minor-pre-major": true,
  "draft": true,
  "force-tag-creation": true,
  "packages": { ".": {} }
}
```

`draft: true` 加 `force-tag-creation: true` 的效果是：先建 tag 和草稿 Release，产物上传、验收通过后，再由发版 workflow 公开。

## 为机器人开的发版 PR 派发 CI（S11）

```yaml
      - id: release
        uses: googleapis/release-please-action@v5
      - if: steps.release.outputs.prs_created == 'true'
        env:
          GH_TOKEN: ${{ github.token }}
          PR_JSON: ${{ steps.release.outputs.pr }}
        run: gh workflow run ci.yml --ref "$(jq -r .headBranchName <<<"$PR_JSON")" -R "$GITHUB_REPOSITORY"
```

这需要 `permissions: actions: write`，CI 那边还要声明 `on: workflow_dispatch`。

## 从 tag 发版：先草稿，验收后公开（S1、S9、S10）

```yaml
on:
  workflow_call:   { inputs: { tag: { type: string, required: true } } }
  workflow_dispatch: { inputs: { tag: { type: string, required: true } } }   # 手动重跑入口
jobs:
  release:
    environment: release        # 用 Environment 限制只有 main 能用发版凭据
    permissions: { contents: write, packages: write, id-token: write }
    steps:
      - uses: actions/checkout@v5
        with: { ref: "refs/tags/${{ inputs.tag }}", fetch-depth: 0, persist-credentials: false }
      - name: 只允许重建草稿
        env: { GH_TOKEN: "${{ github.token }}", TAG: "${{ inputs.tag }}" }
        run: |
          git merge-base --is-ancestor "$TAG" origin/main
          for i in 1 2 3 4 5; do d=$(gh release view "$TAG" --json isDraft --jq .isDraft) && break; sleep 3; done
          [ "$d" = true ]           # 已公开的版本拒绝重建
      # ……构建、签名、推送（与演练调用同一个命令）……
      # ……下载产物、验签、核对 checksum、确认各镜像标签指向同一个 digest、按平台跑冒烟测试……
      - run: gh release edit "$TAG" --draft=false --latest
        env: { GH_TOKEN: "${{ github.token }}", TAG: "${{ inputs.tag }}" }
```

## 演练推送到本地镜像仓库（D9b-b）

```yaml
  release-dryrun:
    services:
      registry: { image: "registry:2", ports: ["5000:5000"] }
    steps:
      - uses: docker/setup-buildx-action@v3
        with: { driver-opts: network=host }   # buildx 容器要能访问 localhost:5000
      # 把镜像名改成 localhost:5000/<name>，执行推送，再用 imagetools inspect 按 digest 验证、按平台运行
```

## 定时任务失败时自动建议题（D17c）

```yaml
      - if: failure() && github.event_name == 'schedule'
        env: { GH_TOKEN: "${{ github.token }}" }
        run: |
          title="定时任务失败：${GITHUB_WORKFLOW}"
          gh issue list --state open --search "in:title \"$title\"" --json number --jq '.[0].number' | grep -q . ||
            gh issue create --title "$title" --body "${GITHUB_SERVER_URL}/${GITHUB_REPOSITORY}/actions/runs/${GITHUB_RUN_ID}"
```

这需要 job 级的 `permissions: issues: write`。
