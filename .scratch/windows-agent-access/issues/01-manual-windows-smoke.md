<!--
SPDX-FileCopyrightText: Copyright (c) 2022-2026 trobonox <hello@trobo.dev>

SPDX-License-Identifier: Apache-2.0
-->

# 01: Manual Windows smoke test

Spec: `.scratch/windows-agent-access/spec.md`. Vocabulary: `GLOSSARY.md`.

**What to build:** A person verifies agent access on a real Windows install with Node.js, Kanri, and Claude Code or Cursor.

**Blocked by:** Windows named-pipe relay, helper paths, Settings, and bundled helper (Tasks 1–5).

**Status:** ready-for-human

- [ ] Node.js is on PATH. WSL is not used.
- [ ] Settings shows Agents on Windows.
- [ ] The copied Claude Code command uses PowerShell quoting and the bundled helper path in an installed build.
- [ ] Agent access off reports the off error; Kanri closed reports the closed error.
- [ ] Cursor or Claude Code can list boards and change a card; the change is still there after restart.
- [ ] The debug build and installed build use different pipes.
- [ ] Another user account cannot open the pipe.
- [ ] First-instance rejection: occupy the pipe name before Kanri binds, then turn agent access on. Kanri logs that it could not open the pipe and leaves agent access unavailable. For a debug build, in PowerShell start `node -e "require('net').createServer().listen('\\\\.\\pipe\\tech.trobonox.kanri.agent-dev')"` and leave it running, then start Kanri with agent access on. Use `\\.\pipe\tech.trobonox.kanri.agent` for an installed build.
- [ ] Settings shows "An agent is connected" while Cursor or Claude Code is attached, and "No agent connected" after that client exits.
- [ ] After quitting and reopening Kanri, a tool call from the same Cursor or Claude Code session succeeds without restarting the helper.
- [ ] Pipe DACL: with agent access on, dump the security descriptor and confirm only the current user is allowed. In PowerShell:

```powershell
Add-Type -TypeDefinition @"
using System;
using System.ComponentModel;
using System.Runtime.InteropServices;
public static class NamedPipeAcl {
  [DllImport("advapi32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
  static extern uint GetNamedSecurityInfo(string name, int type, uint info, out IntPtr owner, out IntPtr group, out IntPtr dacl, out IntPtr sacl, out IntPtr sd);
  [DllImport("advapi32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
  static extern uint ConvertSecurityDescriptorToStringSecurityDescriptor(IntPtr sd, uint rev, uint info, out IntPtr str, out uint len);
  [DllImport("kernel32.dll")] static extern IntPtr LocalFree(IntPtr h);
  public static string GetSddl(string pipe) {
    IntPtr owner, group, dacl, sacl, sd, str; uint len;
    uint err = GetNamedSecurityInfo(pipe, 6, 4, out owner, out group, out dacl, out sacl, out sd);
    if (err != 0) throw new Win32Exception((int)err);
    err = ConvertSecurityDescriptorToStringSecurityDescriptor(sd, 1, 4, out str, out len);
    if (err != 0) throw new Win32Exception((int)err);
    string sddl = Marshal.PtrToStringUni(str);
    LocalFree(str); LocalFree(sd);
    return sddl;
  }
}
"@
[NamedPipeAcl]::GetSddl('\\.\pipe\tech.trobonox.kanri.agent-dev')
```

  Use `\\.\pipe\tech.trobonox.kanri.agent` for an installed build. The SDDL should grant generic-all only to the current user SID (`D:(A;;GA;;;S-1-5-21-...)`) and should not include Everyone (`WD`) or Anonymous (`AN`). Then sign in as a second local account and try to open the same pipe; the open must fail.
