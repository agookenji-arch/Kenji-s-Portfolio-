/* Peach Mango Pie Management System
   Browser client only. Security is enforced by Supabase Auth + Row Level Security.
*/
const cfg = window.APP_CONFIG || {};
const hasConfig = cfg.SUPABASE_URL && cfg.SUPABASE_ANON_KEY &&
  !cfg.SUPABASE_URL.includes("YOUR-PROJECT") && !cfg.SUPABASE_ANON_KEY.includes("YOUR_SUPABASE");
const sb = hasConfig ? window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY) : null;
const $ = (id) => document.getElementById(id);
const grades = ["Grade 7","Grade 8","Grade 9","Grade 10","Grade 11","Grade 12"];
const peso = (n) => new Intl.NumberFormat("en-PH",{style:"currency",currency:"PHP"}).format(Number(n||0));
const dateText = (v) => v ? new Date(v+"T00:00:00").toLocaleDateString("en-PH") : "—";
let currentUser = null, currentProfile = null, customers = [], products = [], orders = [], modalMode = null, editingId = null, reportRows = [];

function toast(msg){$("toast").textContent=msg;$("toast").classList.add("show");setTimeout(()=>$("toast").classList.remove("show"),2600)}
function esc(v){return String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function showLogin(){ $("loginView").classList.remove("hidden");$("appView").classList.add("hidden"); }
function showApp(){ $("loginView").classList.add("hidden");$("appView").classList.remove("hidden"); }
function setPage(page){
  document.querySelectorAll(".page").forEach(x=>x.classList.add("hidden"));
  $(page+"Page").classList.remove("hidden");
  document.querySelectorAll(".nav-link").forEach(x=>x.classList.toggle("active",x.dataset.page===page));
  const titles={dashboard:"Dashboard",customers:"Customers",products:"Products",orders:"Orders",reports:"Grade-level reports"};
  $("pageTitle").textContent=titles[page];$("pageEyebrow").textContent=page==="dashboard"?"OVERVIEW":page.toUpperCase();
  if(page==="reports")renderReports();
}
function field(name,label,type="text",value="",opts=null,required=true,full=false){
  let control="";
  if(type==="select") control=`<select id="f_${name}" ${required?"required":""}>${opts.map(o=>`<option value="${esc(o.value)}" ${String(value)===String(o.value)?"selected":""}>${esc(o.label)}</option>`).join("")}</select>`;
  else control=`<input id="f_${name}" type="${type}" value="${esc(value)}" ${required?"required":""} ${type==="number"?'min="0" step="0.01"':""}>`;
  return `<div class="field ${full?"full-field":""}"><label for="f_${name}">${label}</label>${control}</div>`;
}
function openModal(mode,title,fields,id=null){
  modalMode=mode;editingId=id;$("modalTitle").textContent=title;$("modalFields").innerHTML=fields;$("modalMessage").textContent="";$("recordDialog").showModal();
}
function closeModal(){$("recordDialog").close();$("recordForm").reset();modalMode=null;editingId=null}
function val(name){return $("f_"+name)?.value?.trim()??""}
function customerOptions(){return customers.map(c=>({value:c.id,label:`${c.full_name} — ${c.grade_level} / ${c.section||"No section"}`}))}
function productOptions(){return products.filter(p=>p.is_available).map(p=>({value:p.id,label:`${p.name} — ${peso(p.price)}`}))}
async function loadAll(){
  const [c,p,o]=await Promise.all([
    sb.from("customers").select("*").order("full_name"),
    sb.from("products").select("*").order("name"),
    sb.from("orders").select("*, customers(full_name,grade_level,section), products(name)").order("order_date",{ascending:false})
  ]);
  for(const r of [c,p,o])if(r.error)throw r.error;
  customers=c.data||[];products=p.data||[];orders=o.data||[];
  renderDashboard();renderCustomers();renderProducts();renderOrders();renderReports();
}
function renderDashboard(){
  $("statCustomers").textContent=customers.length;
  $("statOrders").textContent=orders.length;
  $("statSales").textContent=peso(orders.reduce((s,o)=>s+Number(o.total_amount||0),0));
  $("statBalance").textContent=peso(orders.reduce((s,o)=>s+Math.max(0,Number(o.total_amount||0)-Number(o.amount_paid||0)),0));
  $("recentOrders").innerHTML=orders.slice(0,6).map(o=>`<tr><td><strong>${esc(o.id.slice(0,8).toUpperCase())}</strong></td><td>${esc(o.customers?.full_name||"Deleted customer")}</td><td>${esc(o.customers?.grade_level||"—")}</td><td>${dateText(o.order_date)}</td><td>${peso(o.total_amount)}</td><td>${statusTag(o.payment_status)}</td></tr>`).join("")||emptyRow(6,"No orders recorded yet.");
}
function statusTag(s){return `<span class="tag ${(s||"unpaid").toLowerCase()}">${esc(s||"Unpaid")}</span>`}
function emptyRow(n,msg){return `<tr><td colspan="${n}" class="empty">${msg}</td></tr>`}
function renderCustomers(){
  const q=($("customerSearch").value||"").toLowerCase(),g=$("gradeFilter").value;
  const rows=customers.filter(c=>(!g||c.grade_level===g)&&[c.full_name,c.section,c.contact_number].join(" ").toLowerCase().includes(q));
  $("customersTable").innerHTML=rows.map(c=>`<tr><td><strong>${esc(c.full_name)}</strong></td><td>${esc(c.grade_level)}</td><td>${esc(c.section||"—")}</td><td>${esc(c.contact_number||"—")}</td><td>${dateText(c.created_at?.slice(0,10))}</td><td><div class="actions"><button class="action-btn" data-edit-customer="${c.id}">Edit</button><button class="action-btn" data-delete-customer="${c.id}">Delete</button></div></td></tr>`).join("")||emptyRow(6,"No matching customers.");
}
function renderProducts(){
  $("productsTable").innerHTML=products.map(p=>`<tr><td><strong>${esc(p.name)}</strong></td><td>${esc(p.description||"—")}</td><td>${peso(p.price)}</td><td>${p.is_available?'<span class="tag paid">Available</span>':'<span class="tag unpaid">Unavailable</span>'}</td><td><div class="actions"><button class="action-btn" data-edit-product="${p.id}">Edit</button><button class="action-btn" data-delete-product="${p.id}">Delete</button></div></td></tr>`).join("")||emptyRow(5,"No products yet. Add Peach Mango Pie as your first product.");
}
function renderOrders(){
  const q=($("orderSearch").value||"").toLowerCase(),f=$("paymentFilter").value;
  const rows=orders.filter(o=>(!f||o.payment_status===f)&&(`${o.id} ${o.customers?.full_name||""}`).toLowerCase().includes(q));
  $("ordersTable").innerHTML=rows.map(o=>`<tr><td><strong>${esc(o.id.slice(0,8).toUpperCase())}</strong></td><td>${esc(o.customers?.full_name||"Deleted customer")}</td><td>${esc(o.customers?.grade_level||"—")}</td><td>${dateText(o.order_date)}</td><td>${o.quantity}</td><td>${peso(o.total_amount)}</td><td>${peso(o.amount_paid)}</td><td>${statusTag(o.payment_status)}</td><td><div class="actions"><button class="action-btn" data-payment="${o.id}">Payment</button><button class="action-btn" data-delete-order="${o.id}">Delete</button></div></td></tr>`).join("")||emptyRow(9,"No matching orders.");
}
function renderReports(){
  reportRows=grades.map(g=>{const cs=customers.filter(c=>c.grade_level===g),os=orders.filter(o=>o.customers?.grade_level===g);return {grade:g,customers:cs.length,orders:os.length,sales:os.reduce((s,o)=>s+Number(o.total_amount||0),0)}});
  $("gradeReports").innerHTML=reportRows.map(r=>`<article class="grade-card"><h3>${r.grade}</h3><div class="grade-metrics"><div><span>Customers</span><strong>${r.customers}</strong></div><div><span>Orders</span><strong>${r.orders}</strong></div><div><span>Sales</span><strong>${peso(r.sales)}</strong></div></div></article>`).join("");
  const max=Math.max(1,...reportRows.map(r=>r.sales));
  $("gradeBars").innerHTML=reportRows.map(r=>`<div class="bar-row"><strong>${r.grade}</strong><div class="bar-track"><div class="bar-fill" style="width:${r.sales/max*100}%"></div></div><span class="bar-value">${peso(r.sales)}</span></div>`).join("");
}
function customerFields(c={}){return field("full_name","Customer full name","text",c.full_name||"")+field("grade_level","Grade level","select",c.grade_level||"Grade 7",grades.map(g=>({value:g,label:g})))+field("section","Section","text",c.section||"",null,false)+field("contact_number","Contact number (optional)","tel",c.contact_number||"",null,false)+field("notes","Notes (optional)","text",c.notes||"",null,false,true)}
function productFields(p={}){return field("name","Product name","text",p.name||"Peach Mango Pie")+field("price","Selling price (PHP)","number",p.price??"")+field("description","Description","text",p.description||"",null,false,true)+field("is_available","Availability","select",String(p.is_available??true),[{value:"true",label:"Available"},{value:"false",label:"Unavailable"}])}
function orderFields(){
  if(!customers.length||!productOptions().length)return null;
  return field("customer_id","Customer","select","",customerOptions())+field("product_id","Product","select","",productOptions())+field("quantity","Quantity","number","1")+field("order_date","Order date","date",new Date().toISOString().slice(0,10))+field("amount_paid","Amount paid (PHP)","number","0",null,true,true);
}
async function saveRecord(e){
  e.preventDefault();$("saveRecordBtn").disabled=true;
  try{
    let result;
    if(modalMode==="customer"){
      const payload={full_name:val("full_name"),grade_level:val("grade_level"),section:val("section")||null,contact_number:val("contact_number")||null,notes:val("notes")||null};
      result=editingId?await sb.from("customers").update(payload).eq("id",editingId):await sb.from("customers").insert(payload);
    }else if(modalMode==="product"){
      const payload={name:val("name"),price:Number(val("price")),description:val("description")||null,is_available:val("is_available")==="true"};
      result=editingId?await sb.from("products").update(payload).eq("id",editingId):await sb.from("products").insert(payload);
    }else if(modalMode==="order"){
      const product=products.find(p=>p.id===val("product_id")),qty=Number(val("quantity")),total=Number(product.price)*qty,paid=Number(val("amount_paid"));
      if(!Number.isFinite(qty)||qty<1||paid<0||paid>total)throw new Error("Enter a valid quantity and payment amount (not more than the order total).");
      const status=paid>=total?"Paid":paid>0?"Partial":"Unpaid";
      result=await sb.from("orders").insert({customer_id:val("customer_id"),product_id:product.id,quantity:qty,unit_price:product.price,total_amount:total,amount_paid:paid,payment_status:status,order_date:val("order_date")});
    }else if(modalMode==="payment"){
      const order=orders.find(o=>o.id===editingId),paid=Number(val("amount_paid"));
      if(paid<0||paid>Number(order.total_amount))throw new Error("Payment must be between ₱0 and the order total.");
      result=await sb.from("orders").update({amount_paid:paid,payment_status:paid>=Number(order.total_amount)?"Paid":paid>0?"Partial":"Unpaid"}).eq("id",editingId);
    }
    if(result?.error)throw result.error;
    closeModal();await loadAll();toast("Record saved successfully.");
  }catch(err){$("modalMessage").textContent=err.message||"Unable to save record."}
  finally{$("saveRecordBtn").disabled=false}
}
async function removeRow(table,id){if(!confirm("Delete this record? This action cannot be undone."))return;const {error}=await sb.from(table).delete().eq("id",id);if(error){toast(error.message);return}await loadAll();toast("Record deleted.")}
function downloadCSV(){
  const rows=[["Grade level","Customers","Orders","Sales (PHP)"],...reportRows.map(r=>[r.grade,r.customers,r.orders,r.sales.toFixed(2)])];
  const csv=rows.map(row=>row.map(v=>`"${String(v).replace(/"/g,'""')}"`).join(",")).join("\r\n");
  const a=document.createElement("a"),url=URL.createObjectURL(new Blob([csv],{type:"text/csv"}));a.href=url;a.download="peach-mango-pie-grade-reports.csv";a.click();URL.revokeObjectURL(url);
}
async function startApp(){
  if(!sb){$("loginMessage").textContent="Setup required: copy config.js.example to config.js and add your Supabase URL and anon key.";return}
  const {data:{session}}=await sb.auth.getSession();
  if(session)await enterApp(session.user);else showLogin();
  sb.auth.onAuthStateChange((_event,session)=>{if(!session){currentUser=null;showLogin()}});
}
async function enterApp(user){
  currentUser=user;
  const {data:profile,error}=await sb.from("profiles").select("role,display_name").eq("id",user.id).single();
  if(error||!profile){await sb.auth.signOut();$("loginMessage").textContent="Your account has no staff profile. Ask the administrator to check access.";showLogin();return}
  currentProfile=profile;$("userEmail").textContent=profile.display_name||user.email;$("userRole").textContent=profile.role==="admin"?"Administrator":"Authorized staff";
  $("todayText").textContent=new Date().toLocaleDateString("en-PH",{weekday:"short",month:"short",day:"numeric",year:"numeric"});
  showApp();try{await loadAll()}catch(e){toast("Database error: "+e.message)}
}
$("loginForm").addEventListener("submit",async e=>{e.preventDefault();if(!sb){startApp();return}$("loginMessage").textContent="Signing in…";const {data,error}=await sb.auth.signInWithPassword({email:$("loginEmail").value,password:$("loginPassword").value});if(error){$("loginMessage").textContent=error.message;return}await enterApp(data.user)});
$("logoutBtn").addEventListener("click",async()=>{await sb.auth.signOut();showLogin()});
document.querySelectorAll(".nav-link").forEach(b=>b.addEventListener("click",()=>setPage(b.dataset.page)));
document.querySelectorAll("[data-go]").forEach(b=>b.addEventListener("click",()=>setPage(b.dataset.go)));
$("addCustomerBtn").addEventListener("click",()=>openModal("customer","Add customer",customerFields()));
$("addProductBtn").addEventListener("click",()=>openModal("product","Add product",productFields()));
$("addOrderBtn").addEventListener("click",()=>{const f=orderFields();if(!f){toast("Add at least one customer and one available product first.");return}openModal("order","Record an order",f)});
$("closeModal").addEventListener("click",closeModal);$("cancelModal").addEventListener("click",closeModal);$("recordForm").addEventListener("submit",saveRecord);
$("customerSearch").addEventListener("input",renderCustomers);$("gradeFilter").addEventListener("change",renderCustomers);$("orderSearch").addEventListener("input",renderOrders);$("paymentFilter").addEventListener("change",renderOrders);$("exportReportBtn").addEventListener("click",downloadCSV);
document.addEventListener("click",e=>{
  const b=e.target.closest("button");if(!b)return;
  if(b.dataset.editCustomer){const c=customers.find(x=>x.id===b.dataset.editCustomer);openModal("customer","Edit customer",customerFields(c),c.id)}
  if(b.dataset.deleteCustomer)removeRow("customers",b.dataset.deleteCustomer);
  if(b.dataset.editProduct){const p=products.find(x=>x.id===b.dataset.editProduct);openModal("product","Edit product",productFields(p),p.id)}
  if(b.dataset.deleteProduct)removeRow("products",b.dataset.deleteProduct);
  if(b.dataset.deleteOrder)removeRow("orders",b.dataset.deleteOrder);
  if(b.dataset.payment){const o=orders.find(x=>x.id===b.dataset.payment);openModal("payment","Update payment",field("amount_paid","Total amount paid (PHP)","number",o.amount_paid,null,true,true),o.id)}
});
startApp();
