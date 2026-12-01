using System;
using System.Diagnostics;
using System.IO;
using System.IO.Compression;
using System.Text;
using System.Windows.Forms;

[assembly: System.Reflection.AssemblyTitle("LS-RP Studio")]
[assembly: System.Reflection.AssemblyProduct("LS-RP Studio")]
[assembly: System.Reflection.AssemblyVersion("1.0.0.0")]
[assembly: System.Reflection.AssemblyFileVersion("1.0.0.0")]

internal static class Program
{
    private static readonly byte[] Marker = Encoding.ASCII.GetBytes("LSRPZIP1");

    [STAThread]
    private static void Main()
    {
        try
        {
            string self = Process.GetCurrentProcess().MainModule.FileName;
            byte[] all = File.ReadAllBytes(self);
            if (all.Length < 16)
            {
                throw new InvalidDataException("安装数据不存在。");
            }

            for (int i = 0; i < Marker.Length; i++)
            {
                if (all[all.Length - Marker.Length + i] != Marker[i])
                {
                    throw new InvalidDataException("安装数据校验失败。");
                }
            }

            long zipLength = BitConverter.ToInt64(all, all.Length - 16);
            long zipStart = all.Length - 16 - zipLength;
            if (zipLength <= 0 || zipStart < 0)
            {
                throw new InvalidDataException("安装数据长度无效。");
            }

            string baseDir = Path.Combine(
                Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                "LS-RP Studio",
                "app"
            );
            string exePath = Path.Combine(baseDir, "LS-RP Log Studio.exe");

            if (!File.Exists(exePath))
            {
                Directory.CreateDirectory(baseDir);
                using (MemoryStream stream = new MemoryStream(all, (int) zipStart, (int) zipLength))
                using (ZipArchive archive = new ZipArchive(stream, ZipArchiveMode.Read))
                {
                    foreach (ZipArchiveEntry entry in archive.Entries)
                    {
                        string relative = entry.FullName.Replace('/', Path.DirectorySeparatorChar);
                        string target = Path.Combine(baseDir, relative);
                        if (string.IsNullOrEmpty(entry.Name))
                        {
                            Directory.CreateDirectory(target);
                            continue;
                        }
                        Directory.CreateDirectory(Path.GetDirectoryName(target));
                        using (Stream input = entry.Open())
                        using (FileStream output = new FileStream(target, FileMode.Create, FileAccess.Write, FileShare.None))
                        {
                            input.CopyTo(output);
                        }
                    }
                }
            }

            Process.Start(new ProcessStartInfo
            {
                FileName = exePath,
                WorkingDirectory = baseDir,
                UseShellExecute = true
            });
        }
        catch (Exception error)
        {
            try
            {
                string logDir = Path.Combine(
                    Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                    "LS-RP Studio"
                );
                Directory.CreateDirectory(logDir);
                File.AppendAllText(
                    Path.Combine(logDir, "launcher.log"),
                    DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss") + " " + error + Environment.NewLine
                );
            }
            catch
            {
            }

            MessageBox.Show(
                "LS-RP Studio 启动失败：\n\n" + error.Message,
                "LS-RP Studio",
                MessageBoxButtons.OK,
                MessageBoxIcon.Error
            );
        }
    }
}
