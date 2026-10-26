create table if not exists agents (
  id serial primary key,
  name text not null,
  role text not null default 'waiter',
  pin_hash text not null,
  demo_pin text,
  active boolean not null default true
);

create table if not exists shifts (
  id serial primary key,
  agent_id int not null references agents(id) on delete cascade,
  label text not null,
  zones text[] not null,
  start_time text not null,
  end_time text not null,
  days int[] not null default '{0,1,2,3,4,5,6}'
);

create table if not exists dining_tables (
  id serial primary key,
  code text unique not null,
  zone text not null,
  description text,
  seats int not null default 4,
  token text unique not null,
  position int not null default 0
);

create table if not exists categories (
  id serial primary key,
  name text not null,
  position int not null default 0
);

create table if not exists items (
  id serial primary key,
  category_id int not null references categories(id) on delete cascade,
  name text not null,
  description text,
  price int not null,
  available boolean not null default true,
  position int not null default 0
);

create table if not exists orders (
  id serial primary key,
  table_id int not null references dining_tables(id),
  agent_id int references agents(id) on delete set null,
  agent_name text,
  status text not null default 'new',
  note text,
  total int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  paid_at timestamptz
);

create table if not exists order_items (
  id serial primary key,
  order_id int not null references orders(id) on delete cascade,
  item_id int references items(id) on delete set null,
  name text not null,
  qty int not null,
  unit_price int not null
);

create index if not exists orders_created_idx on orders(created_at);
create index if not exists orders_status_idx on orders(status);
create index if not exists order_items_order_idx on order_items(order_id);

create table if not exists item_images (
  id serial primary key,
  item_id int not null references items(id) on delete cascade,
  url text not null,
  credit_url text,
  position int not null default 0
);
create index if not exists item_images_item_idx on item_images(item_id, position);
