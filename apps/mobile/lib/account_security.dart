import 'package:flutter/material.dart';
import 'api.dart';

class AccountSecurityPage extends StatefulWidget {
  const AccountSecurityPage({super.key, this.recovery = false});
  final bool recovery;
  @override
  State<AccountSecurityPage> createState() => _AccountSecurityPageState();
}

class _AccountSecurityPageState extends State<AccountSecurityPage> {
  final email = TextEditingController();
  final token = TextEditingController();
  final oldPassword = TextEditingController();
  final newPassword = TextEditingController();
  bool saving = false;
  String? notice;
  bool resetMode = false;
  @override
  void dispose() {
    for (final controller in [email, token, oldPassword, newPassword]) { controller.dispose(); }
    super.dispose();
  }
  Future<void> submit(String mode) async {
    setState(() { saving = true; notice = null; });
    try {
      if (mode == 'forgot') {
        if (!email.text.contains('@')) throw FormatException('Enter a valid email address.');
        await PerfumiaApi.instance.request('POST', '/auth/forgot-password', data: {'email': email.text.trim()});
        if (mounted) setState(() { resetMode = true; notice = 'If an account exists, a recovery email will be sent. Open the link in your email to get the recovery token.'; });
      } else if (mode == 'reset') {
        await PerfumiaApi.instance.request('POST', '/auth/reset-password', data: {'tokenHash': token.text.trim(), 'newPassword': newPassword.text});
        if (mounted) setState(() => notice = 'Password reset. You can now sign in.');
      } else {
        await PerfumiaApi.instance.request('POST', '/auth/change-password', data: {'currentPassword': oldPassword.text, 'newPassword': newPassword.text});
        if (mounted) setState(() => notice = 'Password changed successfully.');
      }
    } catch (e) { if (mounted) setState(() => notice = apiError(e)); }
    finally { if (mounted) setState(() => saving = false); }
  }
  @override
  Widget build(BuildContext context) {
    final recovery = widget.recovery;
    return Scaffold(appBar: AppBar(title: Text(recovery ? 'Recover your account' : 'Account security')),
      body: ListView(padding: const EdgeInsets.all(24), children: [
        const Icon(Icons.lock_outline_rounded, color: Color(0xFF8F3E4D), size: 43),
        const SizedBox(height: 20),
        Text(recovery ? 'Reset your password' : 'Change password', style: const TextStyle(fontSize: 25, fontWeight: FontWeight.bold)),
        const SizedBox(height: 18),
        if (recovery && !resetMode) TextField(controller: email, keyboardType: TextInputType.emailAddress, decoration: const InputDecoration(labelText: 'Account email')),
        if (recovery && resetMode) TextField(controller: token, decoration: const InputDecoration(labelText: 'Recovery token from email link')),
        if (!recovery) TextField(controller: oldPassword, obscureText: true, decoration: const InputDecoration(labelText: 'Current password')),
        if (!recovery || resetMode) ...[
          const SizedBox(height: 14),
          TextField(controller: newPassword, obscureText: true, decoration: const InputDecoration(labelText: 'New password (8+ characters)')),
        ],
        const SizedBox(height: 18),
        FilledButton(onPressed: saving ? null : () => submit(recovery ? (resetMode ? 'reset' : 'forgot') : 'change'),
          child: Text(saving ? 'Please wait...' : recovery ? (resetMode ? 'Reset password' : 'Send recovery email') : 'Save password')),
        if (recovery && resetMode) TextButton(onPressed: () => setState(() => resetMode = false), child: const Text('Request another email')),
        if (notice != null) Padding(padding: const EdgeInsets.all(12), child: Text(notice!)),
      ]));
  }
}
