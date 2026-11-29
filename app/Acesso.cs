// (Secretaria 1.9.1) Tela de entrada: usuário e senha antes de abrir a Secretaria.
// A senha nunca fica escrita: só o resultado do PBKDF2 (SHA-256, 200 000 voltas) com um sal.
// A senha de fábrica vem aqui embaralhada; a que a paróquia trocar fica em <pasta de dados>\acesso.txt
// (usuário, sal e resultado; nada em texto puro). Apagar esse arquivo volta à senha de fábrica.
#if SECRETARIA
using System;
using System.Drawing;
using System.IO;
using System.Security.Cryptography;
using System.Text;
using System.Windows.Forms;

namespace MiguelAngelus
{
    static class Acesso
    {
        const int Voltas = 200000;
        const string UsuarioFabrica = "admin";
        const string SalFabrica = "p+6BF+DRHmKj5Fp2059gEw==";
        const string HashFabrica = "GHSjCEpGw1uydXD5NE4NrVoFMvHGcR/VA4pGbFHROtU=";

        static string Arquivo => Path.Combine(Program.PastaDados, "acesso.txt");

        static byte[] Derivar(string senha, byte[] sal)
        {
            using (var k = new Rfc2898DeriveBytes(Encoding.UTF8.GetBytes(senha ?? ""), sal, Voltas, HashAlgorithmName.SHA256))
                return k.GetBytes(32);
        }

        static bool Iguais(byte[] a, byte[] b)
        {
            if (a.Length != b.Length) return false;
            int d = 0;
            for (int i = 0; i < a.Length; i++) d |= a[i] ^ b[i];
            return d == 0;
        }

        static void Atual(out string usuario, out byte[] sal, out byte[] hash)
        {
            usuario = UsuarioFabrica; sal = Convert.FromBase64String(SalFabrica); hash = Convert.FromBase64String(HashFabrica);
            try
            {
                if (!File.Exists(Arquivo)) return;
                var p = File.ReadAllText(Arquivo, Encoding.UTF8).Trim().Split('\t');
                if (p.Length != 3 || p[0].Trim() == "") return;
                var s = Convert.FromBase64String(p[1]); var h = Convert.FromBase64String(p[2]);
                if (s.Length < 16 || h.Length != 32) return;
                usuario = p[0].Trim(); sal = s; hash = h;
            }
            catch { }
        }

        internal static bool Confere(string usuario, string senha)
        {
            Atual(out var u, out var sal, out var hash);
            var certo = Iguais(Derivar(senha, sal), hash);
            return certo && string.Equals((usuario ?? "").Trim(), u, StringComparison.OrdinalIgnoreCase);
        }

        internal static string UsuarioAtual { get { Atual(out var u, out _, out _); return u; } }

        internal static void Gravar(string usuario, string senha)
        {
            var sal = new byte[16];
            using (var r = RandomNumberGenerator.Create()) r.GetBytes(sal);
            Directory.CreateDirectory(Program.PastaDados);
            var tmp = Arquivo + ".tmp";
            File.WriteAllText(tmp, usuario.Trim() + "\t" + Convert.ToBase64String(sal) + "\t" + Convert.ToBase64String(Derivar(senha, sal)), Encoding.UTF8);
            if (File.Exists(Arquivo)) File.Replace(tmp, Arquivo, null); else File.Move(tmp, Arquivo);
        }

        // true = pode abrir a Secretaria
        internal static bool Entrar()
        {
            // para testes automáticos numa cópia em C:\Temp (MIGUELANGELUS_DADOS): SECRETARIA_SEM_SENHA=1 pula a tela
            if (Environment.GetEnvironmentVariable("SECRETARIA_SEM_SENHA") == "1" && !string.IsNullOrEmpty(Environment.GetEnvironmentVariable("MIGUELANGELUS_DADOS"))) return true;
            using (var f = new TelaEntrada()) return f.ShowDialog() == DialogResult.OK;
        }
    }

    class TelaEntrada : Form
    {
        readonly TextBox usuario = new TextBox(), senha = new TextBox { UseSystemPasswordChar = true };
        readonly Label aviso = new Label { AutoSize = false, ForeColor = Color.Firebrick };
        readonly Button entrar = new Button { Text = "Entrar" };
        int erros;
        readonly Timer espera = new Timer { Interval = 1000 };
        int faltam;

        public TelaEntrada()
        {
            Text = Program.NomeApp;
            if (Program.Icone != null) Icon = Program.Icone;
            FormBorderStyle = FormBorderStyle.FixedDialog;
            MaximizeBox = MinimizeBox = false;
            StartPosition = FormStartPosition.CenterScreen;
            AutoScaleMode = AutoScaleMode.Dpi;
            Font = new Font("Segoe UI", 10f);
            ClientSize = new Size(380, 268);

            var titulo = new Label { Text = "Entrar na Secretaria", Font = new Font("Segoe UI", 14f, FontStyle.Bold), AutoSize = true, Location = new Point(24, 18) };
            var lu = new Label { Text = "Usuário", AutoSize = true, Location = new Point(24, 66) };
            usuario.SetBounds(24, 88, 332, 28);
            var ls = new Label { Text = "Senha", AutoSize = true, Location = new Point(24, 124) };
            senha.SetBounds(24, 146, 332, 28);
            aviso.SetBounds(24, 180, 332, 22);
            entrar.SetBounds(236, 212, 120, 34);
            var trocar = new LinkLabel { Text = "Trocar o usuário ou a senha…", AutoSize = true, Location = new Point(24, 220) };

            Controls.AddRange(new Control[] { titulo, lu, usuario, ls, senha, aviso, entrar, trocar });
            AcceptButton = entrar;
            usuario.Text = Acesso.UsuarioAtual;
            Shown += (s, e) => { senha.Focus(); };

            entrar.Click += (s, e) => Tentar();
            trocar.LinkClicked += (s, e) => Trocar();
            espera.Tick += (s, e) =>
            {
                if (--faltam <= 0) { espera.Stop(); entrar.Enabled = true; aviso.Text = ""; }
                else aviso.Text = $"Muitas tentativas. Espere {faltam} s.";
            };
        }

        void Tentar()
        {
            if (!entrar.Enabled) return;
            Cursor = Cursors.WaitCursor;
            var ok = Acesso.Confere(usuario.Text, senha.Text);
            Cursor = Cursors.Default;
            if (ok) { DialogResult = DialogResult.OK; Close(); return; }
            erros++;
            senha.Clear(); senha.Focus();
            if (erros % 5 == 0) { faltam = 30; entrar.Enabled = false; aviso.Text = $"Muitas tentativas. Espere {faltam} s."; espera.Start(); }
            else aviso.Text = "Usuário ou senha não conferem.";
        }

        void Trocar()
        {
            using (var f = new TelaTrocarSenha())
                if (f.ShowDialog(this) == DialogResult.OK)
                {
                    usuario.Text = Acesso.UsuarioAtual;
                    senha.Clear(); senha.Focus();
                    aviso.ForeColor = Color.SeaGreen; aviso.Text = "Pronto. Entre com a senha nova.";
                }
        }
    }

    class TelaTrocarSenha : Form
    {
        readonly TextBox atualU = new TextBox(), atualS = new TextBox { UseSystemPasswordChar = true },
            novoU = new TextBox(), novaS = new TextBox { UseSystemPasswordChar = true }, novaS2 = new TextBox { UseSystemPasswordChar = true };
        readonly Label aviso = new Label { AutoSize = false, ForeColor = Color.Firebrick };

        public TelaTrocarSenha()
        {
            Text = "Trocar o usuário ou a senha";
            if (Program.Icone != null) Icon = Program.Icone;
            FormBorderStyle = FormBorderStyle.FixedDialog;
            MaximizeBox = MinimizeBox = false;
            ShowInTaskbar = false;
            StartPosition = FormStartPosition.CenterParent;
            AutoScaleMode = AutoScaleMode.Dpi;
            Font = new Font("Segoe UI", 10f);
            ClientSize = new Size(380, 384);

            int y = 16;
            void Campo(string rotulo, TextBox c) { Controls.Add(new Label { Text = rotulo, AutoSize = true, Location = new Point(24, y) }); c.SetBounds(24, y + 22, 332, 28); Controls.Add(c); y += 58; }
            Campo("Usuário atual", atualU);
            Campo("Senha atual", atualS);
            Campo("Usuário novo", novoU);
            Campo("Senha nova (mínimo 6 letras ou números)", novaS);
            Campo("Repita a senha nova", novaS2);
            aviso.SetBounds(24, y, 332, 22); Controls.Add(aviso);
            var ok = new Button { Text = "Trocar" }; ok.SetBounds(236, y + 28, 120, 34);
            var cancelar = new Button { Text = "Cancelar", DialogResult = DialogResult.Cancel }; cancelar.SetBounds(108, y + 28, 120, 34);
            Controls.Add(ok); Controls.Add(cancelar);
            AcceptButton = ok; CancelButton = cancelar;
            atualU.Text = novoU.Text = Acesso.UsuarioAtual;

            ok.Click += (s, e) =>
            {
                if (!Acesso.Confere(atualU.Text, atualS.Text)) { aviso.Text = "O usuário ou a senha atual não conferem."; atualS.Clear(); atualS.Focus(); return; }
                if (novoU.Text.Trim() == "" || novoU.Text.Contains("\t")) { aviso.Text = "Escreva o usuário novo."; novoU.Focus(); return; }
                if (novaS.Text.Length < 6) { aviso.Text = "A senha nova precisa ter 6 ou mais caracteres."; novaS.Focus(); return; }
                if (novaS.Text != novaS2.Text) { aviso.Text = "As duas senhas novas estão diferentes."; novaS2.Clear(); novaS2.Focus(); return; }
                try { Acesso.Gravar(novoU.Text, novaS.Text); DialogResult = DialogResult.OK; Close(); }
                catch (Exception ex) { aviso.Text = "Não deu para guardar: " + ex.Message; }
            };
        }
    }
}
#endif
