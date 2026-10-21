import 'package:flutter/material.dart';
import 'api.dart';
import 'account_security.dart';

const _rose = Color(0xFF8F3E4D);
const _cream = Color(0xFFFCF9F7);
Map<String,dynamic> _map(dynamic v) => v is Map ? Map<String,dynamic>.from(v) : {};
List<dynamic> _items(dynamic response, String key) {
  if (response is List) return response;
  final m = _map(response);
  if (m[key] is List) return m[key] as List;
  if (m['items'] is List) return m['items'] as List;
  final data = m['data'];
  if (data is List) return data;
  final nested = _map(data);
  if (nested[key] is List) return nested[key] as List;
  if (nested['items'] is List) return nested['items'] as List;
  return [];
}
String _date(dynamic v) {
  final d = DateTime.tryParse('${v ?? ''}')?.toLocal();
  return d == null ? '—' : '${d.day}/${d.month}/${d.year}';
}
String _value(dynamic v) => v == null || '$v'.isEmpty ? '—' : '$v';
void _error(BuildContext context, Object e) { if (context.mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(apiError(e)))); }
Widget _panel({required Widget child}) => Card(color: Colors.white, elevation: 0, margin: const EdgeInsets.only(bottom: 12), shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(18)), child: Padding(padding: const EdgeInsets.all(17), child: child));
Widget _line(String label, dynamic value) => Padding(padding: const EdgeInsets.symmetric(vertical: 5), child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [Expanded(child: Text(label, style: const TextStyle(color: Colors.black54))), Expanded(child: Text(_value(value), textAlign: TextAlign.end))]));

class CustomerListPage extends StatefulWidget {
  final String title, endpoint, keyName;
  const CustomerListPage({super.key, required this.title, required this.endpoint, required this.keyName});
  @override State<CustomerListPage> createState() => _CustomerListPageState();
}
class _CustomerListPageState extends State<CustomerListPage> {
  late Future<List<dynamic>> future;
  String query = '', filter = 'ALL';
  @override void initState() { super.initState(); _load(); }
  void _load() => future = PerfumiaApi.instance.request('GET', widget.endpoint).then((v) => _items(v, widget.keyName));
  Future<void> _refresh() async { setState(_load); try { await future; } catch (_) {} }
  Future<void> _action(String method, String path) async { try { await PerfumiaApi.instance.request(method, path); await _refresh(); } catch(e) { if(mounted) _error(context, e); } }
  bool _isDone(String s) => s == 'COMPLETED';
  bool _isOther(String s) => s == 'CANCELLED' || s == 'FAILED';
  Widget _record(Map<String,dynamic> m) {
    final id = '${m['id'] ?? ''}';
    final status = '${m['status'] ?? ''}'.toUpperCase();
    final isOrder = widget.keyName == 'orders', isNotification = widget.keyName == 'notifications';
    final perfume = _map(m['perfume']);
    final title = isOrder ? _value(perfume['name'] ?? m['orderNumber']) : _value(m['title'] ?? m['subject'] ?? m['invoiceNumber'] ?? m['paymentNumber'] ?? m['ticketNumber'] ?? m['id']);
    return _panel(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
      Text(title, style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 17)),
      const SizedBox(height: 7),
      Text(isNotification ? _value(m['message']) : '${_value(m['orderNumber'] ?? m['category'] ?? m['type'])}  ·  ${_date(m['createdAt'])}', style: const TextStyle(color: Colors.black54)),
      if (status.isNotEmpty) Padding(padding: const EdgeInsets.only(top: 8), child: Text(status.replaceAll('_', ' '), style: const TextStyle(color: _rose, fontWeight: FontWeight.w600))),
      if (isNotification && m['read'] == false && id.isNotEmpty) Align(alignment: Alignment.centerRight, child: TextButton.icon(onPressed: () => _action('PATCH', '/user/notifications/${Uri.encodeComponent(id)}/read'), icon: const Icon(Icons.done), label: const Text('Mark read'))),
      ExpansionTile(tilePadding: EdgeInsets.zero, title: const Text('View details', style: TextStyle(fontSize: 14)), children: [
        if (isOrder) ...[
          _line('Order number', m['orderNumber']), _line('Recipient', m['recipientName']), _line('Price', m['unitPrice']), _line('Updated', _date(m['updatedAt'])),
          _line('Preparation', _map(m['hardware'])['status']), _line('Message type', _map(m['giftMessage'])['type']),
          if (['CREATED','PENDING_PAYMENT'].contains(status) && id.isNotEmpty) OutlinedButton(onPressed: () async {
            final confirm = await showDialog<bool>(context: context, builder: (c) => AlertDialog(title: const Text('Cancel order?'), content: const Text('This cannot be undone.'), actions: [TextButton(onPressed: () => Navigator.pop(c,false), child: const Text('Keep')), FilledButton(onPressed: () => Navigator.pop(c,true), child: const Text('Cancel order'))]));
            if (confirm == true) await _action('PATCH', '/user/orders/${Uri.encodeComponent(id)}/cancel');
          }, child: const Text('Cancel order')),
          TextButton(onPressed: () => Navigator.push(context, MaterialPageRoute(builder: (_) => CustomerSupportPage(orderId: id))), child: const Text('Need help with this order?')),
        ] else ...[
          for (final e in m.entries) if (!['id','title','subject','message','status','createdAt','read','metadata'].contains(e.key) && e.value is! Map && e.value is! List) _line(e.key, e.value),
          if (widget.keyName == 'tickets') ...[
            _line('Your message', m['message']),
            FutureBuilder<dynamic>(future: id.isEmpty ? Future.value(m) : PerfumiaApi.instance.request('GET', '/user/support/${Uri.encodeComponent(id)}'), builder: (ctx,s) {
              if (s.hasError) return Text(apiError(s.error!));
              if (!s.hasData) return const LinearProgressIndicator();
              final value = _map(s.data), detail = _map(value['ticket'] ?? value['data'] ?? value);
              return _line('Team reply', detail['adminReply'] ?? detail['reply'] ?? 'No reply yet');
            }),
          ],
        ]
      ])
    ]));
  }
  @override Widget build(BuildContext context) => Scaffold(backgroundColor: _cream, appBar: AppBar(title: Text(widget.title), actions: [IconButton(onPressed: _refresh, icon: const Icon(Icons.refresh))]), floatingActionButton: widget.keyName == 'tickets' ? FloatingActionButton.extended(backgroundColor: _rose, foregroundColor: Colors.white, onPressed: () async { await Navigator.push(context, MaterialPageRoute(builder: (_) => const CustomerSupportPage())); _refresh(); }, icon: const Icon(Icons.add), label: const Text('New ticket')) : null, body: FutureBuilder<List<dynamic>>(future: future, builder: (context,s) {
    if (!s.hasData) return s.hasError ? Center(child: Column(mainAxisSize: MainAxisSize.min, children: [Text(apiError(s.error!)), TextButton(onPressed: _refresh, child: const Text('Retry'))])) : const Center(child: CircularProgressIndicator());
    final all = s.data!.map(_map).toList();
    final filtered = all.where((m) {
      final text = [m['orderNumber'],m['recipientName'],_map(m['perfume'])['name'],m['title'],m['subject'],m['ticketNumber']].join(' ').toLowerCase();
      final status = '${m['status'] ?? ''}'.toUpperCase();
      return text.contains(query.toLowerCase()) && (widget.keyName != 'orders' || filter == 'ALL' || (filter == 'ACTIVE' && !_isDone(status) && !_isOther(status)) || (filter == 'COMPLETED' && _isDone(status)) || (filter == 'OTHER' && _isOther(status)));
    }).toList();
    return RefreshIndicator(onRefresh: _refresh, child: ListView(padding: const EdgeInsets.all(18), children: [
      if (widget.keyName == 'orders') ...[
        Text('All ${all.length}  ·  In progress ${all.where((e) => !_isDone('${e['status']}'.toUpperCase()) && !_isOther('${e['status']}'.toUpperCase())).length}  ·  Completed ${all.where((e) => _isDone('${e['status']}'.toUpperCase())).length}'),
        const SizedBox(height: 14),
        Wrap(spacing: 7, children: ['ALL','ACTIVE','COMPLETED','OTHER'].map((f) => ChoiceChip(label: Text(f), selected: filter == f, onSelected: (_) => setState(() => filter = f))).toList()),
      ],
      if (widget.keyName == 'orders' || widget.keyName == 'tickets') TextField(decoration: const InputDecoration(prefixIcon: Icon(Icons.search), hintText: 'Search'), onChanged: (v) => setState(() => query = v)),
      if (widget.keyName == 'notifications') TextButton.icon(onPressed: () => _action('PATCH','/user/notifications/read-all'), icon: const Icon(Icons.done_all), label: const Text('Mark all as read')),
      const SizedBox(height: 12),
      if (filtered.isEmpty) _panel(child: const Text('No matching records yet.')),
      ...filtered.map(_record),
    ]));
  }));
}

class CustomerSettingsPage extends StatefulWidget { const CustomerSettingsPage({super.key}); @override State<CustomerSettingsPage> createState() => _CustomerSettingsPageState(); }
class _CustomerSettingsPageState extends State<CustomerSettingsPage> {
  late Future<Map<String,dynamic>> future;
  final name = TextEditingController();
  final preferences = <String,bool>{};
  bool busy = false;
  final fields = const {'emailNotifications':'Email notifications','pushNotifications':'Push notifications','orderUpdates':'Order updates','paymentUpdates':'Payment updates','supportUpdates':'Support replies','marketingNotifications':'Collections & inspiration'};
  @override void initState() { super.initState(); future = _load(); }
  Future<Map<String,dynamic>> _load() async {
    final data = _map(await PerfumiaApi.instance.profile());
    name.text = '${data['name'] ?? ''}';
    final settings = _map(data['settings']);
    for (final key in fields.keys) { preferences[key] = settings[key] is bool ? settings[key] as bool : key != 'marketingNotifications'; }
    return data;
  }
  @override void dispose() { name.dispose(); super.dispose(); }
  Future<void> _save(bool isName) async {
    if (busy) return;
    if (isName && (name.text.trim().length < 2 || name.text.trim().length > 80)) { _error(context, Exception('Name must be 2–80 characters')); return; }
    setState(() => busy = true);
    try {
      if (isName) { await PerfumiaApi.instance.request('PATCH', '/user/profile', data: {'name': name.text.trim()}); }
      else { await PerfumiaApi.instance.updateSettings(preferences); }
      if (mounted) ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Saved successfully')));
    } catch(e) { if (mounted) _error(context,e); }
    finally { if (mounted) setState(() => busy = false); }
  }
  @override Widget build(BuildContext context) => Scaffold(backgroundColor: _cream, appBar: AppBar(title: const Text('Account settings')), body: FutureBuilder<Map<String,dynamic>>(future: future, builder: (ctx,s) {
    if (s.hasError) return Center(child: Text(apiError(s.error!)));
    if (!s.hasData) return const Center(child: CircularProgressIndicator());
    return ListView(padding: const EdgeInsets.all(18), children: [
      _panel(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [const Text('Personal information', style: TextStyle(fontSize: 20, fontWeight: FontWeight.bold)), const SizedBox(height: 12), TextField(controller: name, decoration: const InputDecoration(labelText: 'Full name')), const SizedBox(height: 10), Text('Email: ${_value(s.data!['email'])}'), const SizedBox(height: 12), FilledButton(onPressed: busy ? null : () => _save(true), child: const Text('Save name'))])),
      _panel(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [const Text('Notification preferences', style: TextStyle(fontSize: 20, fontWeight: FontWeight.bold)), ...fields.entries.map((e) => SwitchListTile(contentPadding: EdgeInsets.zero, activeThumbColor: _rose, title: Text(e.value), value: preferences[e.key] ?? false, onChanged: (v) => setState(() => preferences[e.key] = v))), FilledButton(onPressed: busy ? null : () => _save(false), child: const Text('Save preferences'))])),
      _panel(child: ListTile(leading: const Icon(Icons.lock_outline), title: const Text('Password & security'), trailing: const Icon(Icons.chevron_right), onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const AccountSecurityPage())))),
    ]);
  }));
}

class CustomerSupportPage extends StatefulWidget { final String? orderId; const CustomerSupportPage({super.key,this.orderId}); @override State<CustomerSupportPage> createState() => _CustomerSupportPageState(); }
class _CustomerSupportPageState extends State<CustomerSupportPage> {
  final subject = TextEditingController(), message = TextEditingController();
  String category = 'OTHER', orderId = ''; bool busy = false;
  late final Future<List<dynamic>> orders;
  @override void initState() { super.initState(); orderId = widget.orderId ?? ''; orders = PerfumiaApi.instance.request('GET','/user/orders').then((v) => _items(v,'orders')).catchError((_) => <dynamic>[]); }
  @override void dispose() { subject.dispose(); message.dispose(); super.dispose(); }
  Future<void> _send() async {
    if (subject.text.trim().length < 3 || subject.text.trim().length > 150 || message.text.trim().length < 5 || message.text.trim().length > 3000) { _error(context, Exception('Subject: 3–150 characters. Message: 5–3000 characters.')); return; }
    setState(() => busy = true);
    try { await PerfumiaApi.instance.request('POST','/user/support',data: {'subject': subject.text.trim(),'message': message.text.trim(),'category':category,if(orderId.isNotEmpty)'orderId':orderId});
      if (mounted) { ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Support ticket submitted'))); Navigator.pop(context,true); }
    } catch(e) { if (mounted) _error(context,e); }
    finally { if(mounted) setState(() => busy = false); }
  }
  @override Widget build(BuildContext context) => Scaffold(backgroundColor: _cream,appBar: AppBar(title: const Text('New support ticket')),body: ListView(padding: const EdgeInsets.all(18),children: [
    _panel(child: Column(children: [DropdownButtonFormField<String>(initialValue:category,decoration: const InputDecoration(labelText:'Category'),items: const ['OTHER','ORDER','PAYMENT','DELIVERY','HARDWARE','ACCOUNT'].map((v) => DropdownMenuItem(value:v,child:Text(v))).toList(),onChanged:(v) => setState(() => category=v ?? 'OTHER')),
    FutureBuilder<List<dynamic>>(future:orders,builder:(c,s) { final options = s.data?.map(_map).where((m) => m['id'] != null).toList() ?? []; return DropdownButtonFormField<String>(initialValue: options.any((m) => '${m['id']}' == orderId) ? orderId : '', isExpanded:true,decoration: const InputDecoration(labelText:'Related order (optional)'),items:[const DropdownMenuItem(value:'',child:Text('No related order')),...options.map((m) => DropdownMenuItem(value:'${m['id']}',child:Text(_value(m['orderNumber'] ?? m['id']))))],onChanged:(v) => orderId=v ?? ''); }),
    TextField(controller:subject,maxLength:150,decoration: const InputDecoration(labelText:'Subject')),
    TextField(controller:message,maxLength:3000,maxLines:6,decoration: const InputDecoration(labelText:'Tell us what happened')),
    const SizedBox(height:16),FilledButton(onPressed:busy ? null : _send,child:Text(busy ? 'Submitting…' : 'Submit complaint'))]))
  ]));
}

class CustomerContactPage extends StatefulWidget { const CustomerContactPage({super.key}); @override State<CustomerContactPage> createState() => _CustomerContactPageState(); }
class _CustomerContactPageState extends State<CustomerContactPage> {
  final controllers = {for (final k in ['name','email','subject','message']) k:TextEditingController()}; bool busy = false;
  @override void dispose(){for(final c in controllers.values){c.dispose();} super.dispose();}
  Future<void> _send() async { if(controllers.values.any((c) => c.text.trim().isEmpty)) { _error(context,Exception('Please fill in all fields')); return; } setState(() => busy=true); try {await PerfumiaApi.instance.request('POST','/contact',data:controllers.map((k,v) => MapEntry(k,v.text.trim()))); if(mounted){ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content:Text('Message sent')));Navigator.pop(context);}} catch(e){if(mounted)_error(context,e);} finally {if(mounted)setState(() => busy=false);} }
  @override Widget build(BuildContext context) => Scaffold(backgroundColor:_cream,appBar:AppBar(title:const Text('Contact us')),body:ListView(padding:const EdgeInsets.all(18),children:[_panel(child:Column(children:[const Text('We would love to hear from you',style:TextStyle(fontSize:20,fontWeight:FontWeight.bold)),const SizedBox(height:15),...controllers.entries.map((e) => Padding(padding:const EdgeInsets.only(bottom:12),child:TextField(controller:e.value,maxLines:e.key == 'message' ? 5 : 1,keyboardType:e.key == 'email' ? TextInputType.emailAddress : TextInputType.text,decoration:InputDecoration(labelText:e.key)))),FilledButton(onPressed:busy?null:_send,child:Text(busy?'Sending…':'Send message'))]))]));
}
