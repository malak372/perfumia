import 'dart:convert';
import 'package:flutter/material.dart';
import 'api.dart';
import 'account_security.dart';
import 'customer_pages.dart';
import 'gift_experience.dart';

const workspaceRose = Color(0xFF8F3E4D);

class WorkspaceEntry {
  final String title, path;
  final IconData icon;
  const WorkspaceEntry(this.title, this.path, this.icon);
}

const adminEntries = <WorkspaceEntry>[
  WorkspaceEntry('Dashboard', '/admin/dashboard', Icons.dashboard_outlined),
  WorkspaceEntry('Perfumes', '/admin/perfumes', Icons.spa_outlined),
  WorkspaceEntry('Orders', '/admin/orders', Icons.shopping_bag_outlined),
  WorkspaceEntry('Users', '/admin/users', Icons.people_outline),
  WorkspaceEntry('Inventory', '/admin/inventory', Icons.inventory_2_outlined),
  WorkspaceEntry('Bins', '/admin/bins', Icons.grid_view_outlined),
  WorkspaceEntry('QR codes', '/admin/qr-codes', Icons.qr_code_rounded),
  WorkspaceEntry('Payments', '/admin/payments', Icons.payments_outlined),
  WorkspaceEntry('Hardware jobs', '/admin/hardware-jobs', Icons.precision_manufacturing_outlined),
  WorkspaceEntry('AI models', '/admin/ai-models', Icons.auto_awesome_outlined),
  WorkspaceEntry('Support tickets', '/admin/support-tickets', Icons.support_agent_outlined),
  WorkspaceEntry('Contact messages', '/admin/contact-messages', Icons.mail_outline),
  WorkspaceEntry('System settings', '/admin/system-settings', Icons.settings_outlined),
];
const userEntries = <WorkspaceEntry>[
  WorkspaceEntry('My orders', '/user/orders', Icons.shopping_bag_outlined),
  WorkspaceEntry('Invoices', '/user/invoices', Icons.receipt_long_outlined),
  WorkspaceEntry('Payments', '/user/payments', Icons.credit_card_outlined),
  WorkspaceEntry('Notifications', '/user/notifications', Icons.notifications_outlined),
  WorkspaceEntry('Support tickets', '/user/support', Icons.support_agent_outlined),
  WorkspaceEntry('My profile', '/user/profile', Icons.person_outline),
  WorkspaceEntry('Contact us', '/contact', Icons.mail_outline),
  WorkspaceEntry('Account security', '/auth/me', Icons.lock_outline),
];

const _cream = Color(0xFFFCF9F7);
const _ink = Color(0xFF32282A);
const _muted = Color(0xFF817276);
const _roseLight = Color(0xFFF7E8E7);

Widget _statCard(String label, dynamic number, IconData icon, {String? sub}) {
  return Container(
    padding: const EdgeInsets.all(17),
    decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(19),
      border: Border.all(color: const Color(0xFFF1E9E7))),
    child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
      Row(mainAxisAlignment: MainAxisAlignment.spaceBetween, children: [
        Flexible(child: Text(label, style: const TextStyle(color: _muted, fontSize: 12, fontWeight: FontWeight.w600))),
        Icon(icon, size: 19, color: workspaceRose),
      ]),
      const SizedBox(height: 12),
      Text('${number ?? '—'}', style: const TextStyle(fontSize: 29, height: 1, fontWeight: FontWeight.w700, color: _ink)),
      if (sub != null) ...[const SizedBox(height: 7), Text(sub, style: const TextStyle(color: _muted, fontSize: 11))],
    ]),
  );
}

Widget _dashboardStats(dynamic response, {bool compact = false}) {
  if (response is! Map) return const Text('Statistics are not available yet.');
  final root = Map<String, dynamic>.from(response);
  final stats = root['statistics'] is Map ? Map<String, dynamic>.from(root['statistics'] as Map) : root;
  Map<String, dynamic> group(String key) => stats[key] is Map ? Map<String, dynamic>.from(stats[key] as Map) : {};
  final users = group('users');
  final perfumes = group('perfumes');
  final orders = group('orders');
  final stock = group('inventory');
  final items = <Widget>[
    _statCard('Total perfumes', perfumes['total'], Icons.spa_outlined, sub: '${perfumes['active'] ?? 0} active'),
    _statCard('Customers', users['total'], Icons.people_outline, sub: '${users['active'] ?? 0} active'),
    _statCard('Orders', orders['total'], Icons.shopping_bag_outlined, sub: '${orders['processing'] ?? 0} processing'),
    _statCard('Storage bins', stock['bins'], Icons.grid_view_outlined, sub: 'Inventory locations'),
  ];
  return Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
    LayoutBuilder(builder: (context, constraints) {
      final width = (constraints.maxWidth - 12) / 2;
      return Wrap(spacing: 12, runSpacing: 12, children: items.map((w) => SizedBox(width: width, child: w)).toList());
    }),
    if (!compact) ...[
      const SizedBox(height: 22),
      const Text('Order overview', style: TextStyle(fontWeight: FontWeight.w700, fontSize: 19, color: _ink)),
      const SizedBox(height: 11),
      Container(padding: const EdgeInsets.all(16), decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(18)),
        child: Column(children: [
          _metricRow('Processing', orders['processing'], Icons.hourglass_top_outlined),
          _metricRow('Completed', orders['completed'], Icons.check_circle_outline),
          _metricRow('Failed', orders['failed'], Icons.error_outline),
          _metricRow('Cancelled', orders['cancelled'], Icons.block_outlined),
        ])),
      const SizedBox(height: 20),
      const Text('Inventory snapshot', style: TextStyle(fontWeight: FontWeight.w700, fontSize: 19, color: _ink)),
      const SizedBox(height: 10),
      Container(padding: const EdgeInsets.all(16), decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(18)),
        child: Column(children: [
          _metricRow('Total quantity', stock['totalQuantity'], Icons.inventory_2_outlined),
          _metricRow('Reserved quantity', stock['totalReservedQuantity'], Icons.bookmark_outline),
          _metricRow('Inactive perfumes', perfumes['inactive'], Icons.remove_circle_outline),
        ])),
    ],
  ]);
}

Widget _metricRow(String label, dynamic value, IconData icon) => Padding(
  padding: const EdgeInsets.symmetric(vertical: 8),
  child: Row(children: [Icon(icon, color: workspaceRose, size: 19), const SizedBox(width: 10),
    Expanded(child: Text(label, style: const TextStyle(color: _ink))),
    Text('${value ?? '—'}', style: const TextStyle(color: workspaceRose, fontWeight: FontWeight.w700, fontSize: 16))]),
);

class WorkspaceHome extends StatelessWidget {
  final bool admin;
  const WorkspaceHome({super.key, this.admin = false});
  @override
  Widget build(BuildContext context) {
    final entries = admin ? adminEntries : userEntries;
    return Scaffold(
      backgroundColor: _cream,
      appBar: AppBar(elevation: 0, backgroundColor: _cream, foregroundColor: workspaceRose,
        title: const Text('PERFUMIA', style: TextStyle(letterSpacing: 2, fontWeight: FontWeight.w600, fontSize: 19)),
        actions: [IconButton(tooltip: 'Sign out', icon: const Icon(Icons.logout_outlined), onPressed: () async {
          await PerfumiaApi.instance.logout();
          if (context.mounted) Navigator.of(context).popUntil((route) => route.isFirst);
        })]),
      body: ListView(padding: const EdgeInsets.fromLTRB(20, 9, 20, 34), children: [
        Container(padding: const EdgeInsets.all(22), decoration: BoxDecoration(
          color: const Color(0xFFF2DEDA), borderRadius: BorderRadius.circular(23)),
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text(admin ? 'ADMIN WORKSPACE' : 'YOUR PERFUMIA', style: const TextStyle(
              letterSpacing: 2, color: workspaceRose, fontWeight: FontWeight.w700, fontSize: 11)),
            const SizedBox(height: 9),
            Text(admin ? 'Your atelier, at a glance.' : 'Welcome back.', style: const TextStyle(
              fontSize: 26, height: 1.15, fontWeight: FontWeight.w700, color: _ink)),
            const SizedBox(height: 9),
            Text(admin ? 'Monitor your store and manage everything in one place.' : 'Manage your account and orders.',
              style: const TextStyle(color: _muted, fontSize: 13, height: 1.5)),
          ])),
        if (admin) ...[
          const SizedBox(height: 25),
          Row(mainAxisAlignment: MainAxisAlignment.spaceBetween, children: [
            const Text('Live overview', style: TextStyle(fontSize: 20, fontWeight: FontWeight.bold, color: _ink)),
            TextButton(onPressed: () => _open(context, adminEntries.first), child: const Text('View all  →')),
          ]),
          FutureBuilder<dynamic>(future: PerfumiaApi.instance.request('GET', '/admin/dashboard'),
            builder: (context, snapshot) {
              if (snapshot.connectionState != ConnectionState.done) {
                return const Padding(
                  padding: EdgeInsets.all(25), child: Center(child: CircularProgressIndicator(color: workspaceRose)));
              }
              if (snapshot.hasError) {
                return Padding(padding: const EdgeInsets.all(10),
                  child: Text('Could not load overview: ${apiError(snapshot.error!)}'));
              }
              return _dashboardStats(snapshot.data, compact: true);
            }),
        ],
        const SizedBox(height: 25),
        Text(admin ? 'Manage your business' : 'Your account',
          style: const TextStyle(fontSize: 20, fontWeight: FontWeight.bold, color: _ink)),
        const SizedBox(height: 12),
        ...entries.where((e) => !(admin && e.path == '/admin/dashboard')).map((e) => Padding(
          padding: const EdgeInsets.only(bottom: 9),
          child: Material(color: Colors.white, borderRadius: BorderRadius.circular(17), child: InkWell(
            borderRadius: BorderRadius.circular(17), onTap: () => admin ? _open(context, e) : openCustomerPage(context, e),
            child: Padding(padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
              child: Row(children: [
                Container(width: 41, height: 41, decoration: BoxDecoration(color: _roseLight,
                  borderRadius: BorderRadius.circular(12)), child: Icon(e.icon, color: workspaceRose, size: 21)),
                const SizedBox(width: 14), Expanded(child: Text(e.title, style: const TextStyle(
                  color: _ink, fontSize: 15, fontWeight: FontWeight.w600))),
                const Icon(Icons.arrow_forward_ios_rounded, size: 15, color: _muted),
              ])),
          )))),
      ]),
    );
  }
  static void _open(BuildContext context, WorkspaceEntry entry) {
    Navigator.of(context).push(MaterialPageRoute(builder: (_) => WorkspaceResource(entry: entry)));
  }
}

class UserAccountHub extends StatelessWidget {
  const UserAccountHub({super.key});

  @override
  Widget build(BuildContext context) {
    final entries = userEntries;
    return Scaffold(
      backgroundColor: _cream,
      appBar: AppBar(title: const Text('My PERFUMIA')),
      body: ListView(padding: const EdgeInsets.fromLTRB(20, 18, 20, 35), children: [
        Container(padding: const EdgeInsets.all(23),
          decoration: BoxDecoration(color: _roseLight, borderRadius: BorderRadius.circular(23)),
          child: const Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Icon(Icons.favorite_border_rounded, color: workspaceRose, size: 31),
            SizedBox(height: 14),
            Text('Your PERFUMIA journey', style: TextStyle(fontSize: 23, color: _ink, fontWeight: FontWeight.w700)),
            SizedBox(height: 7),
            Text('Orders, invoices and help — all together.', style: TextStyle(color: _muted)),
          ])),
        const SizedBox(height: 22),
        Card(color: Colors.white, child: Column(children: [
          ListTile(leading: const Icon(Icons.local_shipping_outlined, color: workspaceRose), title: const Text('Track a gift'), subtitle: const Text('Use a tracking token, even without signing in'), trailing: const Icon(Icons.chevron_right), onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const GiftTrackingPage()))),
          const Divider(height: 1),
          ListTile(leading: const Icon(Icons.card_giftcard_outlined, color: workspaceRose), title: const Text('Open a QR gift'), subtitle: const Text('Read a special gift message'), trailing: const Icon(Icons.chevron_right), onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const GiftRevealPage()))),
        ])),
        const SizedBox(height: 12),
        ...entries.map((entry) => Padding(padding: const EdgeInsets.only(bottom: 11),
          child: Material(color: Colors.white, borderRadius: BorderRadius.circular(19),
            child: InkWell(borderRadius: BorderRadius.circular(19), onTap: () {
              openCustomerPage(context, entry);
            }, child: Padding(padding: const EdgeInsets.all(17), child: Row(children: [
              Container(width: 46, height: 46, decoration: BoxDecoration(
                color: _roseLight, borderRadius: BorderRadius.circular(14)),
                child: Icon(entry.icon, color: workspaceRose)),
              const SizedBox(width: 14),
              Expanded(child: Text(entry.title, style: const TextStyle(color: _ink,
                fontWeight: FontWeight.w600, fontSize: 16))),
              const Icon(Icons.chevron_right_rounded, color: workspaceRose),
            ])))))),
      ]),
    );
  }
}

class WorkspaceResource extends StatefulWidget {
  final WorkspaceEntry entry;
  const WorkspaceResource({super.key, required this.entry});
  @override
  State<WorkspaceResource> createState() => _WorkspaceResourceState();
}

class _WorkspaceResourceState extends State<WorkspaceResource> {
  late Future<dynamic> result;
  String userFilter = 'All';
  @override
  void initState() { super.initState(); reload(); }
  void reload() { result = widget.entry.path == '/contact' ? Future<dynamic>.value(<String, dynamic>{}) : PerfumiaApi.instance.request('GET', widget.entry.path); }
  Future<void> refresh() async { setState(reload); try { await result; } catch (_) {} }
  Map<String, dynamic> unwrap(dynamic data) {
    if (data is! Map) return {};
    final root = Map<String, dynamic>.from(data);
    if (root['data'] is Map) {
      final nested = Map<String, dynamic>.from(root['data'] as Map);
      if (nested.values.any((v) => v is List)) return {...root, ...nested};
    }
    return root;
  }

  List<dynamic> rows(dynamic data) {
    if (data is List) return data;
    final map = unwrap(data);
    for (final k in ['items', 'data', 'results', 'inventory', 'orders', 'users',
      'perfumes', 'tickets', 'notifications', 'invoices', 'bins', 'payments',
      'jobs', 'models', 'codes', 'messages', 'settings']) {
      if (map[k] is List) return map[k] as List;
    }
    return [];
  }

  String get section => widget.entry.path.split('/').last;

  String sectionDescription() => switch (section) {
    'inventory' => 'View available stock and storage information.',
    'orders' => 'Track customer orders and fulfillment.',
    'payments' => 'Review your payment history.',
    'hardware-jobs' => 'Monitor your connected machine tasks.',
    'support-tickets' || 'support' => 'Manage customer questions and requests.',
    'system-settings' => 'Manage your store configuration.',
    'users' => 'Manage customers and administrator accounts.',
    _ => 'View and manage your ${widget.entry.title.toLowerCase()}.',
  };

  String emptyDescription() => switch (section) {
    'orders' => 'Orders will appear here when customers place them.',
    'payments' => 'Payment transactions will appear here when available.',
    'hardware-jobs' => 'There are no hardware tasks to track right now.',
    'support-tickets' || 'support' => 'New support requests will appear here.',
    'system-settings' => 'No system settings are available yet.',
    'inventory' => 'No inventory records are available yet.',
    _ => 'There are no records to display right now.',
  };

  String friendlyDate(dynamic value) {
    final date = DateTime.tryParse('${value ?? ''}')?.toLocal();
    if (date == null) return '';
    String two(int number) => number.toString().padLeft(2, '0');
    return '${two(date.day)}/${two(date.month)}/${date.year}';
  }

  String friendlyStatus(dynamic value) {
    final str = '${value ?? ''}'.replaceAll('_', ' ').trim();
    if (str.isEmpty) return '';
    return str[0].toUpperCase() + str.substring(1).toLowerCase();
  }

  String titleFor(Map<String, dynamic> m, int index) {
    if (section == 'inventory') {
      final perfume = m['perfume'];
      if (perfume is Map && perfume['name'] != null) return '${perfume['name']}';
      for (final key in ['perfumeName', 'name', 'sku', 'binCode']) {
        if ('${m[key] ?? ''}'.isNotEmpty) return '${m[key]}';
      }
      final bin = m['bin'];
      if (bin is Map && bin['code'] != null) return 'Bin ${bin['code']}';
      return 'Stock item ${index + 1}';
    }
    for (final key in ['name', 'title', 'subject', 'orderNumber', 'reference',
      'sku', 'email', 'code', 'key']) {
      if ('${m[key] ?? ''}'.isNotEmpty) return '${m[key]}';
    }
    return '${widget.entry.title} #${index + 1}';
  }

  String subtitleFor(Map<String, dynamic> m) {
    final pieces = <String>[];
    if (section == 'inventory') {
      final bin = m['bin'];
      if (bin is Map && bin['code'] != null) pieces.add('Bin ${bin['code']}');
      if (m['quantity'] != null) pieces.add('Quantity: ${m['quantity']}');
      if (m['reservedQuantity'] != null && m['reservedQuantity'] != 0) {
        pieces.add('Reserved: ${m['reservedQuantity']}');
      }
    } else {
      if (m['role'] != null) pieces.add(friendlyStatus(m['role']));
      if (m['status'] != null) pieces.add(friendlyStatus(m['status']));
      if (m['amount'] != null) pieces.add('Amount: ${m['amount']}');
      if (m['brand'] != null) pieces.add('${m['brand']}');
    }
    if (m['createdAt'] != null) {
      final date = friendlyDate(m['createdAt']);
      if (date.isNotEmpty) pieces.add(date);
    }
    return pieces.join('  ·  ');
  }

  Widget emptyState() => Container(
    margin: const EdgeInsets.only(top: 20),
    padding: const EdgeInsets.symmetric(horizontal: 28, vertical: 38),
    decoration: BoxDecoration(color: Colors.white,
      borderRadius: BorderRadius.circular(24),
      border: Border.all(color: const Color(0xFFF1E9E7))),
    child: Column(children: [
      Container(width: 72, height: 72,
        decoration: const BoxDecoration(color: _roseLight, shape: BoxShape.circle),
        child: Icon(widget.entry.icon, color: workspaceRose, size: 33)),
      const SizedBox(height: 18),
      Text('No ${widget.entry.title.toLowerCase()} yet', textAlign: TextAlign.center,
        style: const TextStyle(color: _ink, fontWeight: FontWeight.w700, fontSize: 19)),
      const SizedBox(height: 9),
      Text(emptyDescription(), textAlign: TextAlign.center,
        style: const TextStyle(color: _muted, height: 1.5, fontSize: 13)),
    ]));

  Widget overviewHeader(int count, {int? total}) => Column(
    crossAxisAlignment: CrossAxisAlignment.start, children: [
      Text(widget.entry.title, style: const TextStyle(
        fontSize: 25, fontWeight: FontWeight.w700, color: _ink)),
      const SizedBox(height: 5),
      Text(sectionDescription(), style: const TextStyle(color: _muted, fontSize: 13)),
      const SizedBox(height: 18),
      Container(padding: const EdgeInsets.symmetric(horizontal: 17, vertical: 14),
        decoration: BoxDecoration(color: _roseLight, borderRadius: BorderRadius.circular(17)),
        child: Row(children: [
          Icon(widget.entry.icon, color: workspaceRose, size: 23),
          const SizedBox(width: 12),
          Expanded(child: Text(total == 1 ? '1 record' : '${section == 'users' && userFilter != 'All' ? count : (total ?? count)} records',
            style: const TextStyle(color: _ink, fontWeight: FontWeight.w600))),
        ])),
      const SizedBox(height: 12),
    ]);

  Widget summaryFor(Map<String, dynamic> map) {
    final summary = map['summary'];
    if (summary is! Map || summary.isEmpty) return const SizedBox.shrink();
    final allowed = ['total', 'open', 'inProgress', 'resolved', 'closed'];
    return Container(margin: const EdgeInsets.only(bottom: 18), padding: const EdgeInsets.all(15),
      decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(20)),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        const Text('Ticket overview', style: TextStyle(fontWeight: FontWeight.w700,
          fontSize: 17, color: _ink)),
        const SizedBox(height: 12),
        ...allowed.where((k) => summary[k] != null).map((k) => _metricRow(
          k == 'inProgress' ? 'In progress' : friendlyStatus(k),
          summary[k], Icons.circle_outlined)),
      ]));
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: Text(widget.entry.title), actions: [IconButton(onPressed: refresh,
      icon: const Icon(Icons.refresh))]),
    persistentFooterButtons: widget.entry.path == '/user/notifications' ? [
      TextButton.icon(onPressed: () async {
        try {
          await PerfumiaApi.instance.request('PATCH', '/user/notifications/read-all');
          await refresh();
        } catch (error) {
          if (context.mounted) {
            ScaffoldMessenger.of(context).showSnackBar(
              SnackBar(content: Text(apiError(error))));
          }
        }
      }, icon: const Icon(Icons.done_all_rounded), label: const Text('Mark all as read')),
    ] : null,
    floatingActionButton: _canCreate(widget.entry.path) ? FloatingActionButton.extended(
      backgroundColor: workspaceRose, foregroundColor: Colors.white,
      icon: const Icon(Icons.add), label: const Text('New'), onPressed: () => _newItem(context)) : null,
    backgroundColor: _cream,
    body: RefreshIndicator(onRefresh: refresh, child: FutureBuilder<dynamic>(future: result,
      builder: (context, snapshot) {
        if (snapshot.connectionState != ConnectionState.done) return const Center(child: CircularProgressIndicator());
        if (snapshot.hasError) {
          return ListView(children: [const SizedBox(height: 60),
          const Icon(Icons.error_outline, size: 46, color: workspaceRose),
          Padding(padding: const EdgeInsets.all(20), child: Text(apiError(snapshot.error!), textAlign: TextAlign.center)),
          TextButton(onPressed: refresh, child: const Text('Try again'))]);
        }
        final data = snapshot.data;
        if (widget.entry.path == '/admin/dashboard') {
          return ListView(padding: const EdgeInsets.fromLTRB(18, 22, 18, 40), children: [
            const Text('Business overview', style: TextStyle(fontSize: 25, fontWeight: FontWeight.w700, color: _ink)),
            const SizedBox(height: 6),
            const Text('Live statistics from your PERFUMIA store', style: TextStyle(color: _muted)),
            const SizedBox(height: 22),
            _dashboardStats(data),
          ]);
        }
        if (widget.entry.path == '/contact') {
          return ListView(padding: const EdgeInsets.all(24), children: [
            const Icon(Icons.mail_outline_rounded, size: 54, color: workspaceRose),
            const SizedBox(height: 17),
            const Text('We would love to hear from you', style: TextStyle(
              fontSize: 23, fontWeight: FontWeight.w700, color: _ink)),
            const SizedBox(height: 12),
            const Text('Ask a question or send us your feedback.', style: TextStyle(color: _muted)),
            const SizedBox(height: 25),
            FilledButton.icon(onPressed: () => _newItem(context),
              icon: const Icon(Icons.edit_outlined), label: const Text('Write a message')),
          ]);
        }
        if (widget.entry.path == '/user/profile') {
          final raw = data is Map ? Map<String, dynamic>.from(data) : <String, dynamic>{};
          final profile = raw['profile'] is Map ? Map<String, dynamic>.from(raw['profile']) :
              raw['user'] is Map ? Map<String, dynamic>.from(raw['user']) : raw;
          return ListView(padding: const EdgeInsets.all(20), children: [
            const Text('Personal information', style: TextStyle(fontSize: 23, fontWeight: FontWeight.w700)),
            const SizedBox(height: 15),
            ...profile.entries.where((e) => ['name', 'email', 'role', 'createdAt'].contains(e.key))
              .map((e) => _valueTile(e.key, e.value)),
            const SizedBox(height: 18),
            FilledButton.icon(onPressed: () async {
              final changed = await Navigator.push<bool>(context, MaterialPageRoute(builder: (_) => WorkspaceEditor(
                title: 'Edit profile', path: '/user/profile', method: 'PATCH', fields: const ['name'],
                initial: {'name': profile['name'] ?? ''})));
              if (changed == true) await refresh();
            }, icon: const Icon(Icons.edit_outlined), label: const Text('Update my name')),
          ]);
        }
        final list = rows(data);
        final map = unwrap(data);
        final pagination = map['pagination'] is Map
          ? Map<String, dynamic>.from(map['pagination'] as Map) : <String, dynamic>{};
        final total = pagination['total'] is num ? (pagination['total'] as num).toInt() : null;
        final usableList = section == 'users' && userFilter != 'All'
          ? list.where((item) => item is Map &&
              '${item['role']}'.toUpperCase() == (userFilter == 'Admins' ? 'ADMIN' : 'USER')).toList()
          : list;
        return ListView(padding: const EdgeInsets.fromLTRB(18, 22, 18, 105), children: [
          overviewHeader(usableList.length, total: total),
          if (section == 'support-tickets') summaryFor(map),
          if (section == 'users') ...[
            Wrap(spacing: 8, children: ['All', 'Customers', 'Admins'].map((filter) =>
              ChoiceChip(label: Text(filter), selected: userFilter == filter,
                selectedColor: _roseLight,
                onSelected: (_) => setState(() => userFilter = filter))).toList()),
            const SizedBox(height: 13),
          ],
          if (usableList.isEmpty) emptyState(),
          ...usableList.asMap().entries.map((record) {
            final item = record.value;
            final m = item is Map
              ? Map<String, dynamic>.from(item)
              : <String, dynamic>{'value': item};
            final title = titleFor(m, record.key);
            final subtitle = subtitleFor(m);
            return Padding(padding: const EdgeInsets.only(bottom: 11),
              child: Material(color: Colors.white, borderRadius: BorderRadius.circular(19),
                child: InkWell(borderRadius: BorderRadius.circular(19), onTap: () async {
                  await Navigator.push(context, MaterialPageRoute(builder: (_) =>
                    WorkspaceDetail(path: widget.entry.path, value: m, title: title)));
                  refresh();
                }, child: Padding(padding: const EdgeInsets.symmetric(horizontal: 15, vertical: 15),
                  child: Row(children: [
                    Container(width: 43, height: 43, decoration: BoxDecoration(
                      color: _roseLight, borderRadius: BorderRadius.circular(13)),
                      child: Icon(widget.entry.icon, color: workspaceRose, size: 22)),
                    const SizedBox(width: 12),
                    Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                      Text(title, maxLines: 2, overflow: TextOverflow.ellipsis,
                        style: const TextStyle(color: _ink, fontSize: 15, fontWeight: FontWeight.w700)),
                      if (subtitle.isNotEmpty) ...[
                        const SizedBox(height: 5),
                        Text(subtitle, maxLines: 2, overflow: TextOverflow.ellipsis,
                          style: const TextStyle(color: _muted, fontSize: 12, height: 1.4)),
                      ],
                    ])),
                    const SizedBox(width: 8),
                    const Icon(Icons.chevron_right_rounded, color: workspaceRose),
                  ]))),
              ));
          }),
          if ((pagination['totalPages'] is num) &&
              (pagination['totalPages'] as num) > 1)
            Padding(padding: const EdgeInsets.only(top: 10), child: Text(
              'Page ${pagination['page'] ?? 1} of ${pagination['totalPages']}',
              textAlign: TextAlign.center, style: const TextStyle(color: _muted))),
        ]);
      })),
  );
  bool _canCreate(String path) => ['/admin/perfumes', '/admin/bins', '/admin/ai-models', '/user/support', '/contact'].contains(path);
  Future<void> _newItem(BuildContext context) async {
    final fields = switch(widget.entry.path) {
      '/admin/perfumes' => ['sku', 'name', 'brand', 'price', 'fragranceFamily', 'notes', 'tags'],
      '/admin/bins' => ['code', 'name', 'capacity'],
      '/admin/ai-models' => ['name', 'version', 'description'],
      '/contact' => ['name', 'email', 'subject', 'message'],
      _ => ['category', 'subject', 'message'],
    };
    await Navigator.push(context, MaterialPageRoute(builder: (_) => WorkspaceEditor(
      title: 'New ${widget.entry.title}', path: widget.entry.path, method: 'POST', fields: fields)));
    refresh();
  }
}

Widget _valueTile(String key, dynamic value) {
  String readable(String input) => input.replaceAllMapped(RegExp(r'([a-z])([A-Z])'), (m) => '${m[1]} ${m[2]}')
    .replaceAll('_', ' ').replaceFirstMapped(RegExp(r'^.'), (m) => m[0]!.toUpperCase());
  if (value is Map) {
    return Card(color: Colors.white, child: Padding(padding: const EdgeInsets.all(15),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Text(readable(key), style: const TextStyle(color: workspaceRose, fontWeight: FontWeight.bold, fontSize: 16)),
        const SizedBox(height: 9),
        ...value.entries.map((e) => Padding(padding: const EdgeInsets.symmetric(vertical: 6), child: Row(
          children: [Expanded(child: Text(readable('${e.key}'), style: const TextStyle(color: _muted))),
            Text('${e.value}', style: const TextStyle(fontWeight: FontWeight.w600, color: _ink))]))),
      ])));
  }
  if (value is List) {
    return Card(color: Colors.white, child: Padding(padding: const EdgeInsets.all(15), child: Column(
      crossAxisAlignment: CrossAxisAlignment.start, children: [
        Text(readable(key), style: const TextStyle(color: workspaceRose, fontWeight: FontWeight.bold)),
        const SizedBox(height: 8),
        if (value.isEmpty) const Text('No items') else ...value.map((v) => Padding(
          padding: const EdgeInsets.symmetric(vertical: 4), child: Text(v is Map ? v.values.join(' · ') : '$v'))),
      ])));
  }
  return Card(color: Colors.white, child: ListTile(
    title: Text(readable(key), style: const TextStyle(color: _muted, fontSize: 13)),
    subtitle: Padding(padding: const EdgeInsets.only(top: 5), child: Text('$value',
      style: const TextStyle(color: _ink, fontSize: 16, fontWeight: FontWeight.w600)))));
}

class WorkspaceDetail extends StatelessWidget {
  final String path, title;
  final Map<String, dynamic> value;
  const WorkspaceDetail({super.key, required this.path, required this.value, required this.title});
  @override
  Widget build(BuildContext context) {
    final id = value['id']?.toString() ?? value['token']?.toString() ?? value['key']?.toString();
    return Scaffold(appBar: AppBar(title: Text(title)), body: ListView(padding: const EdgeInsets.all(14), children: [
      ...value.entries.where((e) => ![
        'id', 'perfumeId', 'binId', 'userId', 'orderId', 'passwordHash',
        'updatedAt', 'deletedAt', 'metadata',
      ].contains(e.key)).map((e) => _valueTile(e.key, e.value)),
      if (id != null && path.startsWith('/admin/')) ...[
        const SizedBox(height: 16),
        if (['/admin/perfumes', '/admin/users', '/admin/bins', '/admin/ai-models'].contains(path))
          FilledButton.icon(icon: const Icon(Icons.edit_outlined), label: const Text('Edit record'),
            onPressed: () => Navigator.push(context, MaterialPageRoute(builder: (_) => WorkspaceEditor(
              title: 'Edit $title', path: '$path/${Uri.encodeComponent(id)}', method: 'PATCH',
              fields: value.keys.where((k) => !['id', 'createdAt', 'updatedAt', 'deletedAt', 'passwordHash'].contains(k)).toList(),
              initial: value)))),
        if (path == '/admin/perfumes') ...[
          _action(context, 'Activate', '$path/$id/activate', 'PATCH'),
          _action(context, 'Deactivate', '$path/$id/deactivate', 'PATCH'),
        ],
        if (path == '/admin/users') ...[
          _action(context, 'Restore account', '$path/$id/restore', 'PATCH'),
          _action(context, 'Unlock account', '$path/$id/unlock', 'PATCH'),
        ],
        if (path == '/admin/hardware-jobs') ...[
          _action(context, 'Retry job', '$path/$id/retry', 'PATCH'),
          _action(context, 'Cancel job', '$path/$id/cancel', 'PATCH'),
        ],
        if (path == '/admin/orders' || path == '/admin/support-tickets' || path == '/admin/contact-messages')
          FilledButton(onPressed: () => Navigator.push(context, MaterialPageRoute(builder: (_) => WorkspaceEditor(
            title: 'Update status', path: '$path/$id/status', method: 'PATCH', fields: const ['status']))),
            child: const Text('Change status')),
        if (path == '/admin/support-tickets' || path == '/admin/contact-messages')
          FilledButton(onPressed: () => Navigator.push(context, MaterialPageRoute(builder: (_) => WorkspaceEditor(
            title: 'Reply', path: '$path/$id/reply', method: 'PATCH', fields: const ['reply']))),
            child: const Text('Send reply')),
      ],
      if (id != null && path == '/user/orders') _action(context, 'Cancel order', '$path/$id/cancel', 'PATCH'),
      if (id != null && path == '/user/notifications') _action(context, 'Mark as read', '$path/$id/read', 'PATCH'),
    ]));
  }
  Widget _action(BuildContext context, String name, String endpoint, String method) => OutlinedButton(
    onPressed: () async {
      final confirm = await showDialog<bool>(context: context, builder: (_) => AlertDialog(
        title: Text(name), content: const Text('Apply this action?'), actions: [
          TextButton(onPressed: () => Navigator.pop(context, false), child: const Text('Back')),
          FilledButton(onPressed: () => Navigator.pop(context, true), child: const Text('Confirm'))]));
      if (confirm != true) return;
      try { await PerfumiaApi.instance.request(method, endpoint); if (context.mounted) {
        ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Updated successfully')));
        Navigator.pop(context);
      }} catch(e) { if (context.mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(apiError(e)))); }
    }, child: Text(name));
}

class WorkspaceEditor extends StatefulWidget {
  final String title, path, method;
  final List<String> fields;
  final Map<String, dynamic> initial;
  const WorkspaceEditor({super.key, required this.title, required this.path, required this.method,
    required this.fields, this.initial = const {}});
  @override
  State<WorkspaceEditor> createState() => _WorkspaceEditorState();
}
class _WorkspaceEditorState extends State<WorkspaceEditor> {
  final values = <String, TextEditingController>{};
  bool saving = false;
  @override void initState() { super.initState();
    for (final key in widget.fields) {
      final value = widget.initial[key] ?? (key == 'category' ? 'OTHER' : null);
      values[key] = TextEditingController(text: value is List ? value.join(', ') : value is Map ? jsonEncode(value) : value?.toString() ?? '');
    }
  }
  @override void dispose() { for (final v in values.values) { v.dispose(); } super.dispose(); }
  Future<void> save() async {
    setState(() => saving = true);
    final body = <String, dynamic>{};
    for (final e in values.entries) {
      if (e.value.text.trim().isEmpty) continue;
      final old = widget.initial[e.key];
      final text = e.value.text.trim();
      if (old is bool) { body[e.key] = text.toLowerCase() == 'true'; }
      else if (old is num || ['price', 'capacity', 'quantity', 'stock'].contains(e.key)) { body[e.key] = num.tryParse(text) ?? text; }
      else if (old is List || ['notes', 'tags'].contains(e.key)) { body[e.key] = text.split(',').map((v) => v.trim()).where((v) => v.isNotEmpty).toList(); }
      else if (old is Map) { try { body[e.key] = jsonDecode(text); } catch (_) { body[e.key] = text; } }
      else { body[e.key] = text; }
    }
    try { await PerfumiaApi.instance.request(widget.method, widget.path, data: body);
      if (mounted) Navigator.pop(context, true);
    } catch(e) { if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(apiError(e)))); }
    finally { if (mounted) setState(() => saving = false); }
  }
  @override Widget build(BuildContext context) => Scaffold(appBar: AppBar(title: Text(widget.title)),
    body: ListView(padding: const EdgeInsets.all(18), children: [
      ...values.entries.map((e) => Padding(padding: const EdgeInsets.only(bottom: 12),
        child: TextField(controller: e.value, maxLines: ['description', 'message', 'reply'].contains(e.key) ? 4 : 1,
          decoration: InputDecoration(labelText: e.key, helperText: ['notes', 'tags'].contains(e.key) ? 'Separate values with commas' : null)))),
      FilledButton(onPressed: saving ? null : save, child: Text(saving ? 'Saving…' : 'Save')),
    ]));
}

void openCustomerPage(BuildContext context, WorkspaceEntry entry) {
  Widget page;
  switch (entry.path) {
    case '/user/orders': page = const CustomerListPage(title: 'My orders', endpoint: '/user/orders', keyName: 'orders'); break;
    case '/user/invoices': page = const CustomerListPage(title: 'Invoices', endpoint: '/user/invoices', keyName: 'invoices'); break;
    case '/user/payments': page = const CustomerListPage(title: 'Payments', endpoint: '/user/payments', keyName: 'payments'); break;
    case '/user/notifications': page = const CustomerListPage(title: 'Notifications', endpoint: '/user/notifications', keyName: 'notifications'); break;
    case '/user/support': page = const CustomerListPage(title: 'Support & complaints', endpoint: '/user/support', keyName: 'tickets'); break;
    case '/user/profile': page = const CustomerSettingsPage(); break;
    case '/contact': page = const CustomerContactPage(); break;
    case '/auth/me': page = const AccountSecurityPage(); break;
    default: page = WorkspaceResource(entry: entry);
  }
  Navigator.push(context, MaterialPageRoute(builder: (_) => page));
}
