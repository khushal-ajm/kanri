// SPDX-FileCopyrightText: Copyright (c) 2022-2026 trobonox <hello@trobo.dev>
//
// SPDX-License-Identifier: GPL-3.0-or-later

//! Windows named-pipe listener for agent access.
//!
//! The pipe is created with a DACL that grants access only to the current
//! process user, rejects remote clients, and uses byte mode. The first
//! instance is created with `FILE_FLAG_FIRST_PIPE_INSTANCE` so Kanri does not
//! attach to a pipe another process already owns.

use std::ffi::c_void;
use std::io;
use std::ptr;

use tokio::net::windows::named_pipe::{NamedPipeServer, PipeMode, ServerOptions};
use windows_sys::Win32::Foundation::{CloseHandle, LocalFree, HANDLE};
use windows_sys::Win32::Security::Authorization::{
    ConvertSidToStringSidW, ConvertStringSecurityDescriptorToSecurityDescriptorW, SDDL_REVISION_1,
};
use windows_sys::Win32::Security::{
    GetTokenInformation, TokenUser, PSECURITY_DESCRIPTOR, SECURITY_ATTRIBUTES, TOKEN_QUERY,
    TOKEN_USER,
};
use windows_sys::Win32::System::Threading::{GetCurrentProcess, OpenProcessToken};

/// Installed builds listen here; debug builds use the `-dev` suffix.
pub const PIPE_NAME: &str = if cfg!(debug_assertions) {
    r"\\.\pipe\tech.trobonox.kanri.agent-dev"
} else {
    r"\\.\pipe\tech.trobonox.kanri.agent"
};

/// A security descriptor that allows only the current process user.
pub struct PipeSecurity {
    descriptor: PSECURITY_DESCRIPTOR,
}

// The descriptor is allocated by ConvertStringSecurityDescriptorToSecurityDescriptorW
// and is only read while creating pipe instances.
unsafe impl Send for PipeSecurity {}

impl PipeSecurity {
    /// Builds `D:(A;;GA;;;<current-user-sid>)`. Never returns a NULL descriptor.
    pub fn for_current_user() -> io::Result<Self> {
        let sid = current_user_sid_string()?;
        let sddl = format!("D:(A;;GA;;;{sid})");
        let wide = to_wide(&sddl);
        let mut descriptor: PSECURITY_DESCRIPTOR = ptr::null_mut();
        let converted = unsafe {
            ConvertStringSecurityDescriptorToSecurityDescriptorW(
                wide.as_ptr(),
                SDDL_REVISION_1,
                &mut descriptor,
                ptr::null_mut(),
            )
        };
        if converted == 0 || descriptor.is_null() {
            return Err(io::Error::last_os_error());
        }
        Ok(Self { descriptor })
    }

    fn attributes(&self) -> SECURITY_ATTRIBUTES {
        SECURITY_ATTRIBUTES {
            nLength: std::mem::size_of::<SECURITY_ATTRIBUTES>() as u32,
            lpSecurityDescriptor: self.descriptor,
            bInheritHandle: 0,
        }
    }
}

impl Drop for PipeSecurity {
    fn drop(&mut self) {
        if !self.descriptor.is_null() {
            unsafe {
                LocalFree(self.descriptor);
            }
            self.descriptor = ptr::null_mut();
        }
    }
}

/// Creates one named-pipe server instance with the current-user DACL.
///
/// The first instance sets `first_pipe_instance`. If that name is already
/// taken, the error is returned so the shared `start` function can leave
/// agent access unavailable.
pub fn create_server(security: &PipeSecurity, first_instance: bool) -> io::Result<NamedPipeServer> {
    let mut options = ServerOptions::new();
    options.pipe_mode(PipeMode::Byte);
    options.reject_remote_clients(true);
    options.first_pipe_instance(first_instance);

    let mut attributes = security.attributes();
    unsafe {
        options.create_with_security_attributes_raw(
            PIPE_NAME,
            &mut attributes as *mut SECURITY_ATTRIBUTES as *mut c_void,
        )
    }
}

fn current_user_sid_string() -> io::Result<String> {
    let mut token: HANDLE = ptr::null_mut();
    let opened = unsafe { OpenProcessToken(GetCurrentProcess(), TOKEN_QUERY, &mut token) };
    if opened == 0 {
        return Err(io::Error::last_os_error());
    }
    let token = TokenHandle(token);

    let mut needed = 0u32;
    unsafe {
        GetTokenInformation(token.0, TokenUser, ptr::null_mut(), 0, &mut needed);
    }
    if needed == 0 {
        return Err(io::Error::last_os_error());
    }

    let words = (needed as usize).div_ceil(std::mem::size_of::<u64>());
    let mut buffer = vec![0u64; words];
    let filled = unsafe {
        GetTokenInformation(
            token.0,
            TokenUser,
            buffer.as_mut_ptr() as *mut c_void,
            needed,
            &mut needed,
        )
    };
    if filled == 0 {
        return Err(io::Error::last_os_error());
    }

    let token_user = unsafe { &*(buffer.as_ptr() as *const TOKEN_USER) };
    let mut sid_string = ptr::null_mut();
    let converted = unsafe { ConvertSidToStringSidW(token_user.User.Sid, &mut sid_string) };
    if converted == 0 || sid_string.is_null() {
        return Err(io::Error::last_os_error());
    }

    let sid = unsafe { wide_ptr_to_string(sid_string) };
    unsafe {
        LocalFree(sid_string as _);
    }
    Ok(sid)
}

struct TokenHandle(HANDLE);

impl Drop for TokenHandle {
    fn drop(&mut self) {
        if !self.0.is_null() {
            unsafe {
                CloseHandle(self.0);
            }
        }
    }
}

fn to_wide(value: &str) -> Vec<u16> {
    value.encode_utf16().chain(std::iter::once(0)).collect()
}

unsafe fn wide_ptr_to_string(ptr: *const u16) -> String {
    let mut len = 0;
    while *ptr.add(len) != 0 {
        len += 1;
    }
    String::from_utf16_lossy(std::slice::from_raw_parts(ptr, len))
}
