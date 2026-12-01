<?php
/**
 * GET /index.php
 *
 * 公开站点首页（落地页）：产品介绍、功能、截图、下载、社区入口、使用统计。
 * 不再使用后台式侧栏；管理后台在 admin.php。
 *
 * 编码：UTF-8（无 BOM），换行：LF
 */

require __DIR__ . '/app/lib/bootstrap.php';
require_once __DIR__ . '/app/lib/site.php';

lsrp_html_entry();

$user = null;
try {
    $user = web_current_user();
} catch (Throwable $e) {
    lsrp_log('首页读取登录态失败: ' . $e->getMessage());
}
$isLogged = is_array($user);
$isAdmin = $isLogged ? site_is_admin($user) : false;
$name = $isLogged ? site_user_name($user) : '';

$stats = array('total' => 0, 'online' => 0, 'today' => 0);
try {
    $stats['total'] = auth_total_users();
    $stats['online'] = auth_online_count();
    $stats['today'] = auth_today_active();
} catch (Throwable $e) {
    lsrp_log('首页统计失败: ' . $e->getMessage());
}

$projects = project_all();
$guild = kook_widget();

$notice = '';
if ($isLogged && lsrp_param('login') === 'ok') {
    $notice = '<div class="lsrp-alert ok mb-4">登录成功，欢迎回来。</div>';
} elseif (!$isLogged && lsrp_param('login') === 'required') {
    $notice = '<div class="lsrp-alert warn mb-4">该页面需要登录后才能访问，请先使用 KOOK 登录。</div>';
} elseif (!$isLogged && lsrp_param('bye') === '1') {
    $notice = '<div class="lsrp-alert mb-4">你已退出登录。</div>';
}

site_head('LS-RP Studio · 个人独立工作室');
site_public_nav($user, $isAdmin);
?>

<div id="pjax-root">
<main class="lsrp-public-main">
  <?= $notice ?>

  <section class="lsrp-landing-hero">
    <div>
      <span class="lsrp-chip"><i class="bi bi-person-badge"></i> PERSONAL STUDIO · 独立开发</span>
      <h1 class="lsrp-landing-title">LS-RP<br /><span>STUDIO</span></h1>
      <p class="lsrp-landing-sub">
        个人独立工作室。一个人，一台电脑，做些自己用得上的小工具。
        开发者 ayorishy，LS-RP Log Studio 是这里的第一个公开项目。
      </p>
      <div class="lsrp-actions">
        <?php if ($isLogged): ?>
          <a class="lsrp-btn primary" href="<?= lsrp_h(site_url('app/account/')) ?>"><i class="bi bi-person"></i><span>进入个人中心</span><i class="bi bi-arrow-right"></i></a>
          <a class="lsrp-btn" href="#projects"><i class="bi bi-grid-1x2"></i><span>看看项目</span></a>
          <?php if ($isAdmin): ?>
            <a class="lsrp-btn" href="<?= lsrp_h(site_url('app/ayorishy/')) ?>"><i class="bi bi-sliders"></i><span>ayorishy</span></a>
          <?php endif; ?>
        <?php else: ?>
          <a class="lsrp-btn primary" href="#projects"><i class="bi bi-grid-1x2"></i><span>看看项目</span></a>
          <a class="lsrp-btn" href="<?= lsrp_h(site_url('app/auth/web-login.php')) ?>"><img class="lsrp-kook-icon" src="<?= lsrp_h(site_asset('kook.png')) ?>" alt="KOOK" /><span>KOOK 登录</span></a>
        <?php endif; ?>
      </div>
      <div class="lsrp-landing-meta">
        <span><i class="bi bi-person"></i> 开发者 ayorishy</span>
        <span><i class="bi bi-heart"></i> 热爱发电</span>
        <span><i class="bi bi-shield-check"></i> 数据留在本地</span>
        <span><i class="bi bi-github"></i> 能开源就开源</span>
      </div>
    </div>

    <div class="lsrp-landing-visual">
      <div class="lsrp-landing-shot">
        <div class="shot-label"><i class="bi bi-window"></i> LS-RP Log Studio · 主界面</div>
        <img src="<?= lsrp_h(site_asset('showcase/main.png')) ?>" alt="LS-RP Log Studio 主界面" loading="lazy" />
      </div>
    </div>
  </section>

  <section class="lsrp-landing-stats">
    <div class="item">
      <div class="label">公开项目</div>
      <div class="value"><?= lsrp_h((string) count($projects)) ?></div>
      <div class="hint">一个人慢慢做</div>
    </div>
    <div class="item">
      <div class="label">注册用户</div>
      <div class="value"><?= lsrp_h((string) $stats['total']) ?></div>
      <div class="hint">使用过 KOOK 登录</div>
    </div>
    <div class="item">
      <div class="label"><span class="lsrp-dot"></span>当前在线</div>
      <div class="value"><?= lsrp_h((string) $stats['online']) ?></div>
      <div class="hint">5 分钟内有心跳</div>
    </div>
  </section>

  <section class="lsrp-landing-section" id="projects">
    <h2>我的项目</h2>
    <p class="section-sub">这里展示我参与开发与维护的项目。点击卡片可以查看每个项目的详细介绍、状态与入口。</p>
    <?php if (count($projects) === 0): ?>
      <div class="lsrp-landing-card"><p>暂时还没有公开项目。</p></div>
    <?php else: ?>
      <div class="lsrp-project-grid">
        <?php foreach ($projects as $project): ?>
          <a class="lsrp-project-card" href="<?= lsrp_h(project_url($project)) ?>" data-pjax>
            <div class="cover">
              <img src="<?= lsrp_h(project_cover_url($project)) ?>" alt="<?= lsrp_h($project['name']) ?>" loading="lazy" />
              <span class="status"><?= lsrp_h(project_status_label($project['status'])) ?></span>
            </div>
            <div class="body">
              <h3><?= lsrp_h($project['name']) ?></h3>
              <p><?= lsrp_h($project['tagline']) ?></p>
              <?php if (count(project_tags($project)) > 0): ?>
                <div class="lsrp-chips">
                  <?php foreach (project_tags($project) as $tag): ?>
                    <span class="lsrp-chip"><?= lsrp_h($tag) ?></span>
                  <?php endforeach; ?>
                </div>
              <?php endif; ?>
            </div>
          </a>
        <?php endforeach; ?>
      </div>
    <?php endif; ?>
  </section>

  <section class="lsrp-landing-section" id="features">
    <h2>关于这个工作室</h2>
    <p class="section-sub">没有什么宏大目标，就是一个人做点自己用得上的东西，顺便分享出来。</p>
    <div class="lsrp-landing-grid">
      <article class="lsrp-landing-card">
        <div class="icon"><i class="bi bi-person"></i></div>
        <h3>独立开发</h3>
        <p>代码、界面、文档、修 bug 都是一个人，更新速度随缘，但不会糊弄。</p>
      </article>
      <article class="lsrp-landing-card">
        <div class="icon"><i class="bi bi-heart"></i></div>
        <h3>用爱发电</h3>
        <p>不靠这个吃饭，也没有 KPI。觉得有意思就做，做完了就放出来。</p>
      </article>
      <article class="lsrp-landing-card">
        <div class="icon"><i class="bi bi-github"></i></div>
        <h3>能开源就开源</h3>
        <p>大部分项目会放在 GitHub，欢迎看代码、提 issue，或者自己 fork 一份。</p>
      </article>
      <article class="lsrp-landing-card">
        <div class="icon"><i class="bi bi-shield-lock"></i></div>
        <h3>本地优先</h3>
        <p>工具就该老老实实待在本地。聊天记录、截图和配置默认都不上传服务器。</p>
      </article>
      <article class="lsrp-landing-card">
        <div class="icon"><i class="bi bi-tools"></i></div>
        <h3>长期维护</h3>
        <p>只要自己还在用，就会继续修。没有 roadmap，只有“这个周末想做点什么”。</p>
      </article>
      <article class="lsrp-landing-card">
        <div class="icon"><i class="bi bi-chat-dots"></i></div>
        <h3>接受建议</h3>
        <p>有想法可以去 GitHub 提 issue，或者来 KOOK 直接说。不一定做，但会看。</p>
      </article>
      <article class="lsrp-landing-card">
        <div class="icon"><i class="bi bi-emoji-neutral"></i></div>
        <h3>不画大饼</h3>
        <p>不承诺“即将上线”，也不写没有排期的 roadmap。做出来了才算。</p>
      </article>
      <article class="lsrp-landing-card">
        <div class="icon"><i class="bi bi-hourglass-split"></i></div>
        <h3>随缘更新</h3>
        <p>有空就修，有想法就更。催更可以，但不保证时间。</p>
      </article>
    </div>
  </section>

  <section class="lsrp-landing-section" id="screens">
    <h2>界面预览</h2>
    <p class="section-sub">应用完整中文界面，深夜与白天主题可随时切换。</p>
    <div class="lsrp-landing-shots">
      <figure>
        <img src="<?= lsrp_h(site_asset('showcase/main.png')) ?>" alt="聊天记录查看器" loading="lazy" />
        <figcaption>聊天记录查看器 · 场次 / 频道 / 发言人筛选</figcaption>
      </figure>
      <figure>
        <img src="<?= lsrp_h(site_asset('showcase/ss-studio.png')) ?>" alt="截图工坊" loading="lazy" />
        <figcaption>截图工坊· 透明聊天框与场景排版</figcaption>
      </figure>
    </div>
  </section>

  <section class="lsrp-landing-section" id="download">
    <div class="lsrp-landing-download">
      <div>
        <h2>下载 LS-RP Log Studio</h2>
        <p>
          直接下载 <code>LS-RP Log Studio 1.0.0.exe</code>，双击运行，无需解压。<br />
          如果浏览器提示风险，请选择“保留”后再运行。
        </p>
        <div class="lsrp-landing-meta">
          <span><i class="bi bi-windows"></i> Windows x64</span>
          <span><i class="bi bi-file-earmark-exe"></i> 单文件 EXE</span>
          <span><i class="bi bi-shield-check"></i> 无需运行库</span>
        </div>
      </div>
      <div class="lsrp-actions">
        <a class="lsrp-btn" href="<?= lsrp_h(SITE_RELEASES_URL) ?>" target="_blank" rel="noopener"><i class="bi bi-download"></i>前往下载</a>
        <a class="lsrp-btn" href="<?= lsrp_h(SITE_GITHUB_URL) ?>" target="_blank" rel="noopener"><i class="bi bi-github"></i>源码仓库</a>
      </div>
    </div>
  </section>

  <section class="lsrp-landing-section" id="community">
    <h2>找到我</h2>
    <p class="section-sub">主要活动在 GitHub 和 KOOK，论坛偶尔也会去逛逛。</p>

    <?php if (is_array($guild)): ?>
      <div class="lsrp-guild-card mb-4">
        <div class="lsrp-guild-head">
          <img class="lsrp-guild-icon" src="<?= lsrp_h($guild['icon']) ?>" alt="<?= lsrp_h($guild['name']) ?>" />
          <div>
            <div class="lsrp-guild-eyebrow">KOOK / COMMUNITY</div>
            <h2><?= lsrp_h($guild['name']) ?></h2>
            <p>来 KOOK 一起聊天、组队开黑，或者只是挂机听歌。</p>
          </div>
        </div>
        <div class="lsrp-online-badge"><span class="lsrp-dot"></span><strong><?= lsrp_h((string) $guild['online']) ?></strong> 在线</div>
        <div class="lsrp-guild-foot">
          <div class="lsrp-guild-members">
            <div class="lsrp-guild-avatars">
              <?php foreach (array_slice($guild['members'], 0, 8) as $member): ?>
                <?php if ($member['avatar'] !== ''): ?>
                  <img src="<?= lsrp_h($member['avatar']) ?>" alt="<?= lsrp_h($member['nickname']) ?>" title="<?= lsrp_h($member['nickname']) ?>" loading="lazy" />
                <?php endif; ?>
              <?php endforeach; ?>
            </div>
            <span class="count"><?= $guild['member_count'] > 0 ? lsrp_h((string) $guild['member_count']) . ' 位成员' : '社区成员' ?></span>
          </div>
          <a class="lsrp-guild-join" href="<?= lsrp_h($guild['invite_url'] !== '' ? $guild['invite_url'] : 'https://kook.vip/TPY7A3') ?>" target="_blank" rel="noopener">
            加入 KOOK
          </a>
        </div>
      </div>
    <?php else: ?>
      <div class="lsrp-guild-card mb-4">
        <div class="lsrp-guild-head">
          <img class="lsrp-guild-icon" src="<?= lsrp_h(site_asset('kook.png')) ?>" alt="KOOK" />
          <div>
            <div class="lsrp-guild-eyebrow">KOOK / SAY HI</div>
            <h2>ayorishy 的 KOOK</h2>
            <p>来 KOOK 一起聊天、组队开黑，或者只是挂机听歌。</p>
          </div>
        </div>
        <div class="lsrp-guild-foot">
          <div class="lsrp-guild-members"><span class="count">KOOK 社区</span></div>
          <a class="lsrp-guild-join" href="https://kook.vip/TPY7A3" target="_blank" rel="noopener">
            加入 KOOK
          </a>
        </div>
      </div>
    <?php endif; ?>

    <div class="lsrp-landing-grid">
      <a class="lsrp-landing-card" href="<?= lsrp_h(SITE_GITHUB_ISSUES_URL) ?>" target="_blank" rel="noopener" data-feedback>
        <div class="icon"><i class="bi bi-flag"></i></div>
        <h3>问题反馈</h3>
        <p>提交 Bug、功能建议，或者单纯来聊两句。</p>
      </a>
      <a class="lsrp-landing-card" href="<?= lsrp_h(SITE_GITHUB_URL) ?>" target="_blank" rel="noopener">
        <div class="icon"><i class="bi bi-github"></i></div>
        <h3>GitHub</h3>
        <p>开源仓库、更新日志与 Fork 说明。</p>
      </a>
    </div>
  </section>

  <footer class="lsrp-landing-footer">
    <div>LS-RP Studio · studio.ayko.cn · © 2026 ayorishy</div>
    <div class="flex flex-wrap items-center gap-3">
      <a href="<?= lsrp_h(SITE_GITHUB_ISSUES_URL) ?>" target="_blank" rel="noopener" data-feedback>问题反馈</a>
      <a href="<?= lsrp_h(SITE_GITHUB_URL) ?>" target="_blank" rel="noopener">GitHub</a>
      <a href="<?= lsrp_h(SITE_ORIGIN_URL) ?>" target="_blank" rel="noopener">原项目</a>
      <?= site_icp() ?>
    </div>
  </footer>
</main>
</div>

<?php site_end(); ?>
