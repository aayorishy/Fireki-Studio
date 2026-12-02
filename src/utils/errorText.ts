/**
 * 统一应用错误提示：把底层错误转换成用户能理解的中文。
 */
export function formatAppError(error: unknown, fallback = '操作失败'): string {
  const raw = error instanceof Error ? error.message : String(error || '');
  const message = raw.trim();
  if (!message) return fallback;

  if (/Failed to fetch|NetworkError|ERR_NETWORK|ENOTFOUND|EAI_AGAIN/i.test(message)) {
    return '网络连接失败，请检查网络或稍后重试。';
  }
  if (/ECONNREFUSED|ETIMEDOUT|连接超时|下载超时/i.test(message)) {
    return '连接超时，请检查服务器状态后重试。';
  }
  if (/ENOENT|no such file|文件不存在/i.test(message)) {
    return '文件不存在，可能已被移动或删除。请重新下载或恢复备份。';
  }
  if (/EACCES|EPERM|permission denied|拒绝访问/i.test(message)) {
    return '没有文件访问权限，请关闭占用文件的程序后重试。';
  }
  if (/EBUSY|occupied|被占用/i.test(message)) {
    return '文件正在被占用，请先关闭 FiveM 后重试。';
  }
  if (/HTTP 401|请先登录/i.test(message)) {
    return '登录已失效，请重新登录后再试。';
  }
  if (/HTTP 403|Forbidden/i.test(message)) {
    return '没有权限执行此操作。';
  }
  if (/HTTP 413|too large|超过.*限制/i.test(message)) {
    return '文件超过服务器上传限制，请检查 Nginx 和 PHP 上传配置。';
  }
  if (/HTTP 5\d\d|服务暂时不可用|Internal Server Error/i.test(message)) {
    return '服务器暂时不可用，请稍后重试。';
  }
  if (/7za|7-zip|解压/i.test(message)) {
    return '压缩包解压失败，请确认文件完整后重试。';
  }
  if (/没有找到 \.rpf|no .*rpf/i.test(message)) {
    return '压缩包内没有找到 .rpf 文件，请确认这是有效的 FiveM 模组。';
  }
  if (/FiveM|mods 目录/i.test(message)) {
    return 'FiveM 目录无效，请在设置中重新选择 FiveM Application Data 或 FiveM.app。';
  }
  return message;
}
