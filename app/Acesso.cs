// (Secretaria 1.9.1) Quem entra na Secretaria: o admin e as pessoas que ele convidar.
//
// - Primeira vez neste computador (sem ninguém cadastrado): a tela pede para criar a senha do admin. Não há senha de fábrica.
// - O admin convida pelo e-mail (Ajustes › 🔒 Acessos): marca o que a pessoa pode usar e recebe um CÓDIGO de 8 letras,
//   que vale 7 dias e uma vez só. A pessoa abre a Secretaria (em qualquer computador ligado à mesma nuvem), clica em
//   "Tenho um convite", põe o e-mail, o código e a senha que quiser. Depois entra com o e-mail e essa senha.
// - Senhas e códigos nunca ficam escritos: só o PBKDF2 (SHA-256, 200 000 voltas) com um sal por pessoa.
// - A lista fica em <pasta de dados>\acessos.json e vai pela nuvem da paróquia (registros seca-<id>, na pasta "secretaria/",
//   só entre as Secretarias; nunca no MiguelAngelus). Pessoa a pessoa vale a mudança mais nova ("atualizado").
// - O admin criado num computador que ainda não viu a nuvem é "soLocal": se a nuvem já tem o admin da paróquia, vale o de lá.
// - Quem pode o quê é conferido na página (o que não pode some da tela); os dados no computador não ficam criptografados.
#if SECRETARIA
using System;
using System.Collections.Generic;
using System.Drawing;
using System.IO;
using System.Linq;
using System.Security.Cryptography;
using System.Text;
using System.Web.Script.Serialization;
using System.Windows.Forms;

namespace MiguelAngelus
{
    class PessoaAcesso
    {
        public string id { get; set; }
        public string email { get; set; }          // o do admin é "admin"
        public string nome { get; set; }
        public bool admin { get; set; }
        public string sal { get; set; }
        public string hash { get; set; }
        public List<string> perms { get; set; } = new List<string>();
        public string convSal { get; set; }
        public string convHash { get; set; }
        public long convValidade { get; set; }     // ms desde 1970 (0 = sem convite)
        public bool removido { get; set; }
        public long atualizado { get; set; }
        public bool soLocal { get; set; }          // admin criado aqui antes de ver a nuvem
    }

    static class Acesso
    {
        // o que se pode liberar para cada pessoa (as chaves batem com js/acessos.js)
        internal static readonly string[] Permissoes = { "agenda", "avisos", "marcacoes", "intencoes", "escala", "calPastoral", "eventos", "campanhas", "ajustes" };
        const int Voltas = 200000;
        const string Letras = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";    // sem 0/O, 1/I
        static readonly JavaScriptSerializer Json = new JavaScriptSerializer();
        static string Arquivo => Path.Combine(Program.PastaDados, "acessos.json");
        static long Agora => DateTimeOffset.UtcNow.ToUnixTimeMilliseconds();

        internal static PessoaAcesso Sessao;

        // ---------- guardar ----------
        static List<PessoaAcesso> Ler()
        {
            try { if (File.Exists(Arquivo)) return Json.Deserialize<List<PessoaAcesso>>(File.ReadAllText(Arquivo, Encoding.UTF8)) ?? new List<PessoaAcesso>(); }
            catch (Exception ex) { try { File.Copy(Arquivo, Arquivo + ".com-erro", true); } catch { } Program.Erro("ler a lista de acessos", ex); }
            return new List<PessoaAcesso>();
        }

        static void Gravar(List<PessoaAcesso> l)
        {
            Directory.CreateDirectory(Program.PastaDados);
            var tmp = Arquivo + ".tmp";
            File.WriteAllText(tmp, Json.Serialize(l), Encoding.UTF8);
            if (File.Exists(Arquivo)) File.Replace(tmp, Arquivo, null); else File.Move(tmp, Arquivo);
        }

        static List<PessoaAcesso> Ativos(List<PessoaAcesso> l) => l.Where(p => !p.removido).ToList();
        static bool MesmoEmail(string a, string b) => string.Equals((a ?? "").Trim(), (b ?? "").Trim(), StringComparison.OrdinalIgnoreCase);

        // ---------- senha ----------
        static byte[] Derivar(string senha, byte[] sal)
        {
            using (var k = new Rfc2898DeriveBytes(Encoding.UTF8.GetBytes(senha ?? ""), sal, Voltas, HashAlgorithmName.SHA256)) return k.GetBytes(32);
        }
        static byte[] Sal() { var s = new byte[16]; using (var r = RandomNumberGenerator.Create()) r.GetBytes(s); return s; }
        static bool Confere(string senha, string sal, string hash)
        {
            if (string.IsNullOrEmpty(sal) || string.IsNullOrEmpty(hash)) return false;
            byte[] a, b;
            try { a = Derivar(senha, Convert.FromBase64String(sal)); b = Convert.FromBase64String(hash); } catch { return false; }
            if (a.Length != b.Length) return false;
            int d = 0; for (int i = 0; i < a.Length; i++) d |= a[i] ^ b[i];
            return d == 0;
        }
        static void PorSenha(PessoaAcesso p, string senha) { var s = Sal(); p.sal = Convert.ToBase64String(s); p.hash = Convert.ToBase64String(Derivar(senha, s)); }
        static string NormalizarCodigo(string c) => new string((c ?? "").ToUpperInvariant().Where(ch => Letras.IndexOf(ch) >= 0).ToArray());

        internal static string SenhaFraca(string s) => (s ?? "").Length < 6 ? "A senha precisa ter 6 ou mais caracteres." : null;

        // ---------- telas ----------
        internal static bool Entrar()
        {
            // testes automáticos numa cópia em C:\Temp (MIGUELANGELUS_DADOS): SECRETARIA_SEM_SENHA=1 entra como admin;
            // SECRETARIA_SEM_SENHA=<e-mail> entra como essa pessoa (precisa existir na lista)
            var teste = Environment.GetEnvironmentVariable("SECRETARIA_SEM_SENHA");
            if (!string.IsNullOrEmpty(teste) && !string.IsNullOrEmpty(Environment.GetEnvironmentVariable("MIGUELANGELUS_DADOS")))
            {
                Sessao = teste == "1" ? Ativos(Ler()).FirstOrDefault(p => p.admin) ?? new PessoaAcesso { id = "admin", email = "admin", nome = "Admin", admin = true }
                                      : Ativos(Ler()).FirstOrDefault(p => MesmoEmail(p.email, teste));
                return Sessao != null;
            }
            Migrar191();
            if (!Ativos(Ler()).Any(p => p.admin))
                using (var c = new TelaCriarAdmin()) if (c.ShowDialog() != DialogResult.OK) return false;
            using (var f = new TelaEntrada()) return f.ShowDialog() == DialogResult.OK;
        }

        // A 1.9.1 tinha um só usuário (acesso.txt: usuário, sal, resultado). Quem já trocou a senha de fábrica lá
        // continua entrando com o mesmo usuário e a mesma senha, agora como admin. A senha de fábrica da 1.9.1 deixa de existir.
        static void Migrar191()
        {
            var velho = Path.Combine(Program.PastaDados, "acesso.txt");
            try
            {
                if (!File.Exists(velho) || Ativos(Ler()).Any(p => p.admin)) return;
                var c = File.ReadAllText(velho, Encoding.UTF8).Trim().Split('\t');
                if (c.Length == 3 && c[0].Trim() != "" && Convert.FromBase64String(c[1]).Length >= 16 && Convert.FromBase64String(c[2]).Length == 32)
                {
                    var l = Ler();
                    l.RemoveAll(p => p.id == "admin");
                    l.Add(new PessoaAcesso { id = "admin", email = c[0].Trim(), nome = "Admin", admin = true, perms = Permissoes.ToList(), sal = c[1], hash = c[2], atualizado = Agora, soLocal = true });
                    Gravar(l);
                }
                File.Move(velho, velho + ".1.9.1");
            }
            catch { }
        }

        internal static string CriarAdmin(string senha)
        {
            var erro = SenhaFraca(senha); if (erro != null) return erro;
            var l = Ler();
            l.RemoveAll(p => p.id == "admin");
            var a = new PessoaAcesso { id = "admin", email = "admin", nome = "Admin", admin = true, perms = Permissoes.ToList(), atualizado = Agora, soLocal = true };
            PorSenha(a, senha);
            l.Add(a); Gravar(l);
            return null;
        }

        internal static bool Login(string email, string senha)
        {
            var p = Ativos(Ler()).FirstOrDefault(x => MesmoEmail(x.email, email));
            if (p == null || !Confere(senha, p.sal, p.hash)) return false;
            Sessao = p; return true;
        }

        // aceitar o convite: devolve null se deu certo, ou o motivo
        internal static string AceitarConvite(string email, string codigo, string senha)
        {
            var erro = SenhaFraca(senha); if (erro != null) return erro;
            var l = Ler();
            var p = Ativos(l).FirstOrDefault(x => MesmoEmail(x.email, email) && !x.admin);
            if (p == null)
                return Ativos(l).Count(x => !x.admin) == 0
                    ? "Este computador ainda não recebeu a lista de pessoas da paróquia. Peça ao admin para entrar aqui e ligar a nuvem da paróquia (Ajustes › Nuvem); depois use o convite."
                    : "Não há convite para este e-mail. Confira o e-mail ou peça um código novo ao admin.";
            if (string.IsNullOrEmpty(p.convHash)) return "Este convite já foi usado. Se esqueceu a senha, peça um código novo ao admin.";
            if (p.convValidade < Agora) return "O código venceu (vale 7 dias). Peça um código novo ao admin.";
            if (!Confere(NormalizarCodigo(codigo), p.convSal, p.convHash)) return "O código não confere.";
            PorSenha(p, senha);
            p.convSal = p.convHash = null; p.convValidade = 0; p.atualizado = Agora;
            Gravar(l);
            return null;
        }

        internal static string TrocarSenha(string email, string atual, string nova)
        {
            var erro = SenhaFraca(nova); if (erro != null) return erro;
            var l = Ler();
            var p = Ativos(l).FirstOrDefault(x => MesmoEmail(x.email, email));
            if (p == null || !Confere(atual, p.sal, p.hash)) return "O e-mail (ou admin) e a senha atual não conferem.";
            PorSenha(p, nova); p.atualizado = Agora;
            Gravar(l);
            return null;
        }

        // ---------- mensagens da página ({tipo:'arquivo', acao:'acesso…'}) ----------
        static object Publico(PessoaAcesso p) => new
        {
            p.id, p.email, p.nome, p.admin, perms = p.admin ? Permissoes.ToList() : p.perms ?? new List<string>(),
            convite = !string.IsNullOrEmpty(p.convHash), validade = p.convValidade, temSenha = !string.IsNullOrEmpty(p.hash)
        };

        static string NovoCodigo(PessoaAcesso p)
        {
            var b = new byte[8]; using (var r = RandomNumberGenerator.Create()) r.GetBytes(b);
            var cod = new string(b.Select(x => Letras[x % Letras.Length]).ToArray());
            var s = Sal(); p.convSal = Convert.ToBase64String(s); p.convHash = Convert.ToBase64String(Derivar(cod, s));
            p.convValidade = Agora + 7L * 24 * 3600 * 1000;
            return cod.Substring(0, 4) + "-" + cod.Substring(4);
        }

        static List<string> LerPerms(Dictionary<string, object> m) =>
            m.TryGetValue("perms", out var v) && v is System.Collections.IEnumerable e && !(v is string)
                ? e.Cast<object>().Select(Convert.ToString).Where(x => Permissoes.Contains(x)).Distinct().ToList() : new List<string>();

        internal static object Mensagem(string acao, Dictionary<string, object> m)
        {
            string S(string k) => m.TryGetValue(k, out var v) ? Convert.ToString(v) : "";
            if (acao == "acessoSessao")
                return Sessao == null ? (object)new { ok = false, erro = "sem sessão" } : new { ok = true, pessoa = Publico(Sessao), permissoes = Permissoes };

            // nuvem: a página manda o que a nuvem tem (registros seca-) e recebe o que deve subir
            if (acao == "acessoDaNuvem") return DaNuvem(m);

            if (Sessao == null || !Sessao.admin) return new { ok = false, erro = "só o admin pode mexer nos acessos" };
            var l = Ler();
            switch (acao)
            {
                case "acessoLista":
                    return new { ok = true, pessoas = Ativos(l).OrderByDescending(p => p.admin).ThenBy(p => p.nome).Select(Publico).ToArray(), permissoes = Permissoes };
                case "acessoConvidar":
                {
                    var email = S("email").Trim();
                    if (!System.Text.RegularExpressions.Regex.IsMatch(email, @"^[^@\s]+@[^@\s]+\.[^@\s]+$")) return new { ok = false, erro = "Escreva um e-mail válido." };
                    var p = l.FirstOrDefault(x => MesmoEmail(x.email, email) && !x.admin);
                    if (p != null && !p.removido) return new { ok = false, erro = "Este e-mail já tem acesso. Use 🔑 Novo código para ele." };
                    if (p == null) { p = new PessoaAcesso { id = Guid.NewGuid().ToString("N").Substring(0, 12) }; l.Add(p); }
                    p.email = email; p.nome = S("nome").Trim(); p.removido = false; p.sal = p.hash = null; p.perms = LerPerms(m);
                    var cod = NovoCodigo(p); p.atualizado = Agora;
                    Gravar(l);
                    return new { ok = true, codigo = cod, pessoa = Publico(p) };
                }
                case "acessoNovoCodigo":   // esqueceu a senha (ou o convite venceu): a senha antiga deixa de valer
                {
                    var p = Ativos(l).FirstOrDefault(x => x.id == S("id") && !x.admin);
                    if (p == null) return new { ok = false, erro = "pessoa não encontrada" };
                    p.sal = p.hash = null;
                    var cod = NovoCodigo(p); p.atualizado = Agora;
                    Gravar(l);
                    return new { ok = true, codigo = cod, pessoa = Publico(p) };
                }
                case "acessoMudar":
                {
                    var p = Ativos(l).FirstOrDefault(x => x.id == S("id") && !x.admin);
                    if (p == null) return new { ok = false, erro = "pessoa não encontrada" };
                    p.nome = S("nome").Trim(); p.perms = LerPerms(m); p.atualizado = Agora;
                    Gravar(l);
                    return new { ok = true, pessoa = Publico(p) };
                }
                case "acessoRemover":
                {
                    var p = Ativos(l).FirstOrDefault(x => x.id == S("id") && !x.admin);
                    if (p == null) return new { ok = false, erro = "pessoa não encontrada" };
                    p.removido = true; p.sal = p.hash = p.convSal = p.convHash = null; p.convValidade = 0; p.perms = new List<string>(); p.atualizado = Agora;
                    Gravar(l);
                    return new { ok = true };
                }
            }
            return new { ok = false, erro = "ação desconhecida: " + acao };
        }

        // Junta a lista da nuvem com a daqui (pessoa a pessoa, a mais nova). Devolve o que a nuvem precisa receber.
        static object DaNuvem(Dictionary<string, object> m)
        {
            var l = Ler();
            var vindos = new List<PessoaAcesso>();
            if (m.TryGetValue("lista", out var v) && v is System.Collections.IEnumerable e)
                foreach (var o in e)
                    try { var p = Json.ConvertToType<PessoaAcesso>(o); if (!string.IsNullOrEmpty(p?.id)) vindos.Add(p); } catch { }
            bool mudou = false; string aviso = null;
            foreach (var n in vindos)
            {
                n.soLocal = false;
                var i = l.FindIndex(x => x.id == n.id);
                if (i < 0) { l.Add(n); mudou = true; continue; }
                var aqui = l[i];
                if ((aqui.id == "admin" && aqui.soLocal) || n.atualizado > aqui.atualizado)
                {
                    if (aqui.id == "admin" && aqui.soLocal) aviso = "Este computador passou a usar o admin da paróquia (o da nuvem): da próxima vez, entre como admin com a senha de lá.";
                    l[i] = n; mudou = true;
                }
            }
            // a nuvem não tinha admin: o deste computador passa a ser o da paróquia
            var adm = l.FirstOrDefault(x => x.id == "admin");
            if (adm != null && adm.soLocal && !vindos.Any(x => x.id == "admin")) { adm.soLocal = false; adm.atualizado = Agora; mudou = true; }
            if (mudou) Gravar(l);
            // a sessão acompanha as mudanças (ex.: o admin mudou as permissões desta pessoa em outro computador)
            if (Sessao != null)
            {
                var s = l.FirstOrDefault(x => x.id == Sessao.id && !x.removido);
                if (s != null && (Sessao.id != "admin" || s.admin)) Sessao = s;
            }
            var subir = l.Where(x => !x.soLocal && !vindos.Any(n => n.id == x.id && n.atualizado >= x.atualizado)).ToList();
            return new { ok = true, subir, aviso, sessao = Sessao == null ? null : Publico(Sessao), saiu = Sessao != null && !l.Any(x => x.id == Sessao.id && !x.removido) };
        }
    }

    // ---------------------------------------------------------------- telas
    class TelaBase : Form
    {
        protected readonly Label aviso = new Label { AutoSize = false, ForeColor = Color.Firebrick };
        protected int y = 16;
        protected TelaBase(string titulo, int largura = 380)
        {
            Text = titulo;
            if (Program.Icone != null) Icon = Program.Icone;
            FormBorderStyle = FormBorderStyle.FixedDialog;
            MaximizeBox = MinimizeBox = false;
            StartPosition = FormStartPosition.CenterScreen;
            AutoScaleMode = AutoScaleMode.Dpi;
            Font = new Font("Segoe UI", 10f);
            ClientSize = new Size(largura, 200);
        }
        protected int L => ClientSize.Width - 48;
        protected void Titulo(string t) { Controls.Add(new Label { Text = t, Font = new Font("Segoe UI", 14f, FontStyle.Bold), AutoSize = true, Location = new Point(24, y) }); y += 40; }
        protected void Texto(string t, int altura) { Controls.Add(new Label { Text = t, AutoSize = false, Size = new Size(L, altura), Location = new Point(24, y), ForeColor = SystemColors.GrayText }); y += altura + 6; }
        protected TextBox Campo(string rotulo, bool senha = false)
        {
            Controls.Add(new Label { Text = rotulo, AutoSize = true, Location = new Point(24, y) });
            var c = new TextBox { UseSystemPasswordChar = senha }; c.SetBounds(24, y + 22, L, 28); Controls.Add(c);
            y += 58; return c;
        }
        protected Button Botoes(string ok, string cancelar = "Cancelar")
        {
            aviso.SetBounds(24, y, L, 40); Controls.Add(aviso); y += 44;
            var b = new Button { Text = ok }; b.SetBounds(24 + L - 130, y, 130, 34); Controls.Add(b);
            if (cancelar != null) { var c = new Button { Text = cancelar, DialogResult = DialogResult.Cancel }; c.SetBounds(24 + L - 268, y, 130, 34); Controls.Add(c); CancelButton = c; }
            AcceptButton = b; y += 50;
            ClientSize = new Size(ClientSize.Width, y);
            return b;
        }
        protected void Erro(string t) { aviso.ForeColor = Color.Firebrick; aviso.Text = t; }
    }

    class TelaCriarAdmin : TelaBase
    {
        public TelaCriarAdmin() : base(Program.NomeApp, 420)
        {
            Titulo("Primeira vez neste computador");
            Texto("Crie a senha do admin da Secretaria (usuário: admin). O admin convida as outras pessoas em Ajustes › Acessos.\n\n" +
                  "Se a paróquia já usa a Secretaria em outro computador, depois de ligar a nuvem da paróquia valem o admin e as pessoas de lá.", 124);
            var s1 = Campo("Senha do admin (mínimo 6 caracteres)", true);
            var s2 = Campo("Repita a senha", true);
            var ok = Botoes("Criar", "Fechar");
            Shown += (s, e) => s1.Focus();
            ok.Click += (s, e) =>
            {
                if (s1.Text != s2.Text) { Erro("As duas senhas estão diferentes."); s2.Clear(); s2.Focus(); return; }
                var erro = Acesso.CriarAdmin(s1.Text);
                if (erro != null) { Erro(erro); s1.Focus(); return; }
                DialogResult = DialogResult.OK; Close();
            };
        }
    }

    class TelaEntrada : TelaBase
    {
        readonly TextBox email, senha;
        readonly Button entrar;
        int erros, faltam;
        readonly Timer espera = new Timer { Interval = 1000 };

        public TelaEntrada() : base(Program.NomeApp)
        {
            Titulo("Entrar na Secretaria");
            email = Campo("E-mail (ou admin)");
            senha = Campo("Senha", true);
            entrar = Botoes("Entrar", null);
            var conv = new LinkLabel { Text = "Tenho um convite", AutoSize = true, Location = new Point(24, entrar.Top - 2) };
            var trocar = new LinkLabel { Text = "Trocar a minha senha", AutoSize = true, Location = new Point(24, entrar.Top + 18) };
            Controls.Add(conv); Controls.Add(trocar);
            Shown += (s, e) => email.Focus();
            entrar.Click += (s, e) => Tentar();
            conv.LinkClicked += (s, e) => { using (var f = new TelaConvite()) if (f.ShowDialog(this) == DialogResult.OK) Pronto(f.Email); };
            trocar.LinkClicked += (s, e) => { using (var f = new TelaTrocarSenha(email.Text)) if (f.ShowDialog(this) == DialogResult.OK) Pronto(f.Email); };
            espera.Tick += (s, e) =>
            {
                if (--faltam <= 0) { espera.Stop(); entrar.Enabled = true; aviso.Text = ""; }
                else Erro($"Muitas tentativas. Espere {faltam} s.");
            };
        }

        void Pronto(string mail)
        {
            email.Text = mail; senha.Clear(); senha.Focus();
            aviso.ForeColor = Color.SeaGreen; aviso.Text = "Pronto. Entre com a sua senha.";
        }

        void Tentar()
        {
            if (!entrar.Enabled) return;
            Cursor = Cursors.WaitCursor;
            var ok = Acesso.Login(email.Text, senha.Text);
            Cursor = Cursors.Default;
            if (ok) { DialogResult = DialogResult.OK; Close(); return; }
            erros++; senha.Clear(); senha.Focus();
            if (erros % 5 == 0) { faltam = 30; entrar.Enabled = false; Erro($"Muitas tentativas. Espere {faltam} s."); espera.Start(); }
            else Erro("E-mail e senha não conferem.");
        }
    }

    class TelaConvite : TelaBase
    {
        internal string Email;
        public TelaConvite() : base("Tenho um convite", 400)
        {
            StartPosition = FormStartPosition.CenterParent; ShowInTaskbar = false;
            Texto("Use o e-mail em que o admin fez o convite e o código de 8 letras que ele passou (vale 7 dias e uma vez só).", 44);
            var em = Campo("E-mail");
            var cod = Campo("Código do convite (ex.: K7QM-2XRP)");
            var s1 = Campo("Crie a sua senha (mínimo 6 caracteres)", true);
            var s2 = Campo("Repita a senha", true);
            var ok = Botoes("Criar a senha");
            ok.Click += (s, e) =>
            {
                if (s1.Text != s2.Text) { Erro("As duas senhas estão diferentes."); s2.Clear(); s2.Focus(); return; }
                Cursor = Cursors.WaitCursor;
                var erro = Acesso.AceitarConvite(em.Text, cod.Text, s1.Text);
                Cursor = Cursors.Default;
                if (erro != null) { Erro(erro); return; }
                Email = em.Text.Trim(); DialogResult = DialogResult.OK; Close();
            };
        }
    }

    class TelaTrocarSenha : TelaBase
    {
        internal string Email;
        public TelaTrocarSenha(string emailAtual) : base("Trocar a minha senha", 400)
        {
            StartPosition = FormStartPosition.CenterParent; ShowInTaskbar = false;
            var em = Campo("E-mail (ou admin)"); em.Text = emailAtual;
            var at = Campo("Senha atual", true);
            var s1 = Campo("Senha nova (mínimo 6 caracteres)", true);
            var s2 = Campo("Repita a senha nova", true);
            Texto("Esqueceu a senha? Peça ao admin um código novo (Ajustes › Acessos › Novo código) e use \"Tenho um convite\".", 44);
            var ok = Botoes("Trocar");
            ok.Click += (s, e) =>
            {
                if (s1.Text != s2.Text) { Erro("As duas senhas novas estão diferentes."); s2.Clear(); s2.Focus(); return; }
                Cursor = Cursors.WaitCursor;
                var erro = Acesso.TrocarSenha(em.Text, at.Text, s1.Text);
                Cursor = Cursors.Default;
                if (erro != null) { Erro(erro); return; }
                Email = em.Text.Trim(); DialogResult = DialogResult.OK; Close();
            };
        }
    }
}
#endif
