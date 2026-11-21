import {
  pgTable,
  serial,
  varchar,
  text,
  timestamp,
  integer,
  boolean,
  numeric,
  pgEnum,
  index,
  uniqueIndex,
  pgView,
  type AnyPgColumn,
} from 'drizzle-orm/pg-core';
import { eq, isNull, relations, sql } from 'drizzle-orm';

export const companies = pgTable('tb_companies', {
  id: serial('id').primaryKey(),
  name: varchar('name', { length: 100 }).notNull(),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  deletedAt: timestamp('deleted_at'),
});

export const vwTbCompaniesAll = pgView('vw_tb_companies_all').as((qb) =>
  qb.select({
    id: companies.id,
    name: companies.name,
    createdAt: companies.createdAt,
    deletedAt: companies.deletedAt,
  }).from(companies),
);

export const vwTbCompanies = pgView('vw_tb_companies').as((qb) =>
  qb.select({
    id: companies.id,
    name: companies.name,
    createdAt: companies.createdAt,
    deletedAt: companies.deletedAt,
  })
    .from(companies)
    .where(isNull(companies.deletedAt)),
);

export const addresses = pgTable('tb_addresses', {
  id: serial('id').primaryKey(),
  addressLine1: text('address_line1'),
  addressLine2: text('address_line2'),
  city: text('city').notNull(),
  state: text('state').notNull(),
  postalCode: text('postal_code').notNull(),
  countryCode: text('country_code').notNull(),
  addressType: text('address_type'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at'),
  deletedAt: timestamp('deleted_at'),
});

export const pessoaType = pgEnum('pessoa_type', ['llc', 'person']);

export const pessoas = pgTable('tb_people', {
  id: serial('id').primaryKey(),
  name: varchar('name', { length: 100 }).notNull(),
  zipcode: text('zipcode').notNull(),
  email: varchar('email', { length: 255 }).notNull(),
  note: text('note'),
  type: pessoaType('type').notNull().default('person'),
  companyId: integer('company_id').references(() => companies.id),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at'),
  deletedAt: timestamp('deleted_at'),
}, (table) => [
  index('tb_pessoa_email_idx').on(table.email),
]);

export const vwTbPeopleAll = pgView('vw_tb_people_all').as((qb) =>
  qb.select({
    id: pessoas.id,
    name: pessoas.name,
    zipcode: pessoas.zipcode,
    email: pessoas.email,
    note: pessoas.note,
    type: pessoas.type,
    companyId: pessoas.companyId,
    companyName: sql<string>`${companies.name}`.as('company_name'),
    createdAt: pessoas.createdAt,
    updatedAt: pessoas.updatedAt,
    deletedAt: pessoas.deletedAt,
    companyCreatedAt: sql<Date>`${companies.createdAt}`.mapWith(companies.createdAt).as('company_created_at'),
    companyDeletedAt: sql<Date | null>`${companies.deletedAt}`.mapWith(companies.deletedAt).as('company_deleted_at'),
  })
    .from(pessoas)
    .innerJoin(companies, eq(pessoas.companyId, companies.id)),
);

export const vwTbPeople = pgView('vw_tb_people').as((qb) =>
  qb.select({
    id: pessoas.id,
    name: pessoas.name,
    zipcode: pessoas.zipcode,
    email: pessoas.email,
    note: pessoas.note,
    type: pessoas.type,
    companyId: pessoas.companyId,
    companyName: sql<string>`${companies.name}`.as('company_name'),
    createdAt: pessoas.createdAt,
    updatedAt: pessoas.updatedAt,
    deletedAt: pessoas.deletedAt,
    companyCreatedAt: sql<Date>`${companies.createdAt}`.mapWith(companies.createdAt).as('company_created_at'),
    companyDeletedAt: sql<Date | null>`${companies.deletedAt}`.mapWith(companies.deletedAt).as('company_deleted_at'),
  })
    .from(pessoas)
    .innerJoin(companies, eq(pessoas.companyId, companies.id))
    .where(isNull(pessoas.deletedAt)),
);

export const peopleAddresses = pgTable('tb_people_addresses', {
  peopleId: integer('people_id')
    .notNull()
    .references(() => pessoas.id),
  addressesId: integer('addresses_id')
    .notNull()
    .references(() => addresses.id),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  deletedAt: timestamp('deleted_at'),
});

export const vwTbPeopleAddressesAll = pgView('vw_tb_people_addresses_all').as((qb) =>
  qb.select({
    id: pessoas.id,
    name: pessoas.name,
    zipcode: pessoas.zipcode,
    email: pessoas.email,
    note: pessoas.note,
    type: pessoas.type,
    companyId: pessoas.companyId,
    createdAt: pessoas.createdAt,
    updatedAt: pessoas.updatedAt,
    deletedAt: pessoas.deletedAt,
    addressId: sql<number>`${addresses.id}`.as('address_id'),
    addressLine1: addresses.addressLine1,
    addressLine2: addresses.addressLine2,
    city: addresses.city,
    state: addresses.state,
    postalCode: addresses.postalCode,
    countryCode: addresses.countryCode,
    addressType: addresses.addressType,
    addressCreatedAt: sql<Date>`${addresses.createdAt}`.as('address_created_at'),
    addressUpdatedAt: sql<Date | null>`${addresses.updatedAt}`.as('address_updated_at'),
    addressDeletedAt: sql<Date | null>`${addresses.deletedAt}`.as('address_deleted_at'),
    linkCreatedAt: sql<Date | null>`${peopleAddresses.createdAt}`.as('link_created_at'),
    linkDeletedAt: sql<Date | null>`${peopleAddresses.deletedAt}`.as('link_deleted_at'),
  })
    .from(pessoas)
    .leftJoin(peopleAddresses, eq(peopleAddresses.peopleId, pessoas.id))
    .innerJoin(addresses, eq(addresses.id, peopleAddresses.addressesId)),
);

export const vwTbPeopleAddresses = pgView('vw_tb_people_addresses').as((qb) =>
  qb.select({
    id: pessoas.id,
    name: pessoas.name,
    zipcode: pessoas.zipcode,
    email: pessoas.email,
    note: pessoas.note,
    type: pessoas.type,
    companyId: pessoas.companyId,
    createdAt: pessoas.createdAt,
    updatedAt: pessoas.updatedAt,
    deletedAt: pessoas.deletedAt,
    addressId: sql<number>`${addresses.id}`.as('address_id'),
    addressLine1: addresses.addressLine1,
    addressLine2: addresses.addressLine2,
    city: addresses.city,
    state: addresses.state,
    postalCode: addresses.postalCode,
    countryCode: addresses.countryCode,
    addressType: addresses.addressType,
    addressCreatedAt: sql<Date>`${addresses.createdAt}`.as('address_created_at'),
    addressUpdatedAt: sql<Date | null>`${addresses.updatedAt}`.as('address_updated_at'),
    addressDeletedAt: sql<Date | null>`${addresses.deletedAt}`.as('address_deleted_at'),
    linkCreatedAt: sql<Date | null>`${peopleAddresses.createdAt}`.as('link_created_at'),
    linkDeletedAt: sql<Date | null>`${peopleAddresses.deletedAt}`.as('link_deleted_at'),
  })
    .from(pessoas)
    .leftJoin(peopleAddresses, eq(peopleAddresses.peopleId, pessoas.id))
    .innerJoin(addresses, eq(addresses.id, peopleAddresses.addressesId))
    .where(isNull(peopleAddresses.deletedAt)),
);

export const menus = pgTable('tb_menus', {
  id: serial('id').primaryKey(),
  name: varchar('name', { length: 100 }).notNull(),
  url: text('url'),
  menuId: integer('menu_id').references((): AnyPgColumn => menus.id),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  deletedAt: timestamp('deleted_at'),
  menuKey: varchar('menu_key', { length: 100 }),
  translationKey: varchar('translation_key', { length: 100 }),
  icon: varchar('icon', { length: 100 }),
  displayOrder: integer('display_order').notNull().default(0),
}, (table) => [
  uniqueIndex('tb_menus_menu_key_unique').on(table.menuKey),
]);

export const vwTbMenusAll = pgView('vw_tb_menus_all').as((qb) =>
  qb.select({
    id: menus.id,
    name: menus.name,
    url: menus.url,
    menuId: menus.menuId,
    createdAt: menus.createdAt,
    deletedAt: menus.deletedAt,
    menuKey: menus.menuKey,
    translationKey: menus.translationKey,
    icon: menus.icon,
    displayOrder: menus.displayOrder,
  }).from(menus),
);

export const vwTbMenus = pgView('vw_tb_menus').as((qb) =>
  qb.select({
    id: menus.id,
    name: menus.name,
    url: menus.url,
    menuId: menus.menuId,
    createdAt: menus.createdAt,
    deletedAt: menus.deletedAt,
    menuKey: menus.menuKey,
    translationKey: menus.translationKey,
    icon: menus.icon,
    displayOrder: menus.displayOrder,
  })
    .from(menus)
    .where(isNull(menus.deletedAt)),
);

export const makes = pgTable('tb_makes', {
  id: serial('id').primaryKey(),
  description: text('description').notNull(),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  deletedAt: timestamp('deleted_at'),
});

export const vwTbMakesAll = pgView('vw_tb_makes_all').as((qb) =>
  qb.select({
    id: makes.id,
    description: makes.description,
    createdAt: makes.createdAt,
    deletedAt: makes.deletedAt,
  }).from(makes),
);

export const vwTbMakes = pgView('vw_tb_makes').as((qb) =>
  qb.select({
    id: makes.id,
    description: makes.description,
    createdAt: makes.createdAt,
    deletedAt: makes.deletedAt,
  })
    .from(makes)
    .where(isNull(makes.deletedAt)),
);

export const models = pgTable('tb_models', {
  id: serial('id').primaryKey(),
  description: text('description').notNull(),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  deletedAt: timestamp('deleted_at'),
});

export const vwTbModelsAll = pgView('vw_tb_models_all').as((qb) =>
  qb.select({
    id: models.id,
    description: models.description,
    createdAt: models.createdAt,
    deletedAt: models.deletedAt,
  }).from(models),
);

export const vwTbModels = pgView('vw_tb_models').as((qb) =>
  qb.select({
    id: models.id,
    description: models.description,
    createdAt: models.createdAt,
    deletedAt: models.deletedAt,
  })
    .from(models)
    .where(isNull(models.deletedAt)),
);

export const trims = pgTable('tb_trims', {
  id: serial('id').primaryKey(),
  description: text('description').notNull(),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  deletedAt: timestamp('deleted_at'),
});

export const vwTbTrimsAll = pgView('vw_tb_trims_all').as((qb) =>
  qb.select({
    id: trims.id,
    description: trims.description,
    createdAt: trims.createdAt,
    deletedAt: trims.deletedAt,
  }).from(trims),
);

export const vwTbTrims = pgView('vw_tb_trims').as((qb) =>
  qb.select({
    id: trims.id,
    description: trims.description,
    createdAt: trims.createdAt,
    deletedAt: trims.deletedAt,
  })
    .from(trims)
    .where(isNull(trims.deletedAt)),
);

export const conditions = pgTable('tb_conditions', {
  id: serial('id').primaryKey(),
  description: text('description').notNull(),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  deletedAt: timestamp('deleted_at'),
});

export const vwTbConditionsAll = pgView('vw_tb_conditions_all').as((qb) =>
  qb.select({
    id: conditions.id,
    description: conditions.description,
    createdAt: conditions.createdAt,
    deletedAt: conditions.deletedAt,
  }).from(conditions),
);

export const vwTbConditions = pgView('vw_tb_conditions').as((qb) =>
  qb.select({
    id: conditions.id,
    description: conditions.description,
    createdAt: conditions.createdAt,
    deletedAt: conditions.deletedAt,
  })
    .from(conditions)
    .where(isNull(conditions.deletedAt)),
);

export const vehicleOwnership = pgEnum('vehicle_ownership', ['paid-off', 'loan', 'lease']);
export const vehicleTitle = pgEnum('vehicle_title', ['clean', 'salvage', 'non-repairable', 'no title']);

export const vehicles = pgTable('tb_vehicles', {
  id: serial('id').primaryKey(),
  vim: text('vim').notNull(),
  year: integer('year').notNull(),
  make: integer('make').notNull().references(() => makes.id),
  model: integer('model').notNull().references(() => models.id),
  trims: integer('trims').references(() => trims.id),
  mileage: integer('mileage'),
  fuelTypePrimary: text('fuel_type_primary'),
  type: text('type'),
  note: text('note'),
  ownership: vehicleOwnership('ownership'),
  title: vehicleTitle('title'),
  plate: text('plate'),
  companyId: integer('company_id').notNull().references(() => companies.id),
  latitude: numeric('latitude', { precision: 9, scale: 6 }),
  longitude: numeric('longitude', { precision: 9, scale: 6 }),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at'),
  deletedAt: timestamp('deleted_at'),
}, (table) => [
  index('tb_vehicles_vim_idx').on(table.vim),
]);

export const vwTbVehiclesAll = pgView('vw_tb_vehicles_all').as((qb) =>
  qb.select({
    id: vehicles.id,
    vim: vehicles.vim,
    year: vehicles.year,
    make: vehicles.make,
    model: vehicles.model,
    trims: vehicles.trims,
    mileage: vehicles.mileage,
    fuelTypePrimary: vehicles.fuelTypePrimary,
    type: vehicles.type,
    note: vehicles.note,
    ownership: vehicles.ownership,
    title: vehicles.title,
    plate: vehicles.plate,
    companyId: vehicles.companyId,
    companyName: sql<string>`${companies.name}`.as('company_name'),
    latitude: vehicles.latitude,
    longitude: vehicles.longitude,
    createdAt: vehicles.createdAt,
    updatedAt: vehicles.updatedAt,
    deletedAt: vehicles.deletedAt,
    companyCreatedAt: sql<Date>`${companies.createdAt}`.mapWith(companies.createdAt).as('company_created_at'),
    companyDeletedAt: sql<Date | null>`${companies.deletedAt}`.mapWith(companies.deletedAt).as('company_deleted_at'),
  })
    .from(vehicles)
    .innerJoin(companies, eq(vehicles.companyId, companies.id)),
);

export const vwTbVehicles = pgView('vw_tb_vehicles').as((qb) =>
  qb.select({
    id: vehicles.id,
    vim: vehicles.vim,
    year: vehicles.year,
    make: vehicles.make,
    model: vehicles.model,
    trims: vehicles.trims,
    mileage: vehicles.mileage,
    fuelTypePrimary: vehicles.fuelTypePrimary,
    type: vehicles.type,
    note: vehicles.note,
    ownership: vehicles.ownership,
    title: vehicles.title,
    plate: vehicles.plate,
    companyId: vehicles.companyId,
    companyName: sql<string>`${companies.name}`.as('company_name'),
    latitude: vehicles.latitude,
    longitude: vehicles.longitude,
    createdAt: vehicles.createdAt,
    updatedAt: vehicles.updatedAt,
    deletedAt: vehicles.deletedAt,
    companyCreatedAt: sql<Date>`${companies.createdAt}`.mapWith(companies.createdAt).as('company_created_at'),
    companyDeletedAt: sql<Date | null>`${companies.deletedAt}`.mapWith(companies.deletedAt).as('company_deleted_at'),
  })
    .from(vehicles)
    .innerJoin(companies, eq(vehicles.companyId, companies.id))
    .where(isNull(vehicles.deletedAt)),
);

export const vehicleConditions = pgTable('tb_vehicle_conditions', {
  vehicleId: integer('vehicle_id')
    .notNull()
    .references(() => vehicles.id),
  conditionsId: integer('conditions_id')
    .notNull()
    .references(() => conditions.id),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  deletedAt: timestamp('deleted_at'),
});

export const vwTbVehicleConditionsAll = pgView('vw_tb_vehicle_conditions_all').as((qb) =>
  qb.select({
    id: vehicles.id,
    vim: vehicles.vim,
    year: vehicles.year,
    make: vehicles.make,
    model: vehicles.model,
    trims: vehicles.trims,
    mileage: vehicles.mileage,
    fuelTypePrimary: vehicles.fuelTypePrimary,
    type: vehicles.type,
    note: vehicles.note,
    ownership: vehicles.ownership,
    title: vehicles.title,
    plate: vehicles.plate,
    companyId: vehicles.companyId,
    latitude: vehicles.latitude,
    longitude: vehicles.longitude,
    createdAt: vehicles.createdAt,
    updatedAt: vehicles.updatedAt,
    deletedAt: vehicles.deletedAt,
    conditionId: sql<number>`${conditions.id}`.as('condition_id'),
    conditionDescription: sql<string>`${conditions.description}`.as('condition_description'),
    conditionCreatedAt: sql<Date | null>`${vehicleConditions.createdAt}`.as('condition_created_at'),
    conditionDeletedAt: sql<Date | null>`${vehicleConditions.deletedAt}`.as('condition_deleted_at'),
    conditionEntityCreatedAt: sql<Date>`${conditions.createdAt}`.as('condition_entity_created_at'),
    conditionEntityDeletedAt: sql<Date | null>`${conditions.deletedAt}`.as('condition_entity_deleted_at'),
  })
    .from(vehicles)
    .leftJoin(vehicleConditions, eq(vehicleConditions.vehicleId, vehicles.id))
    .innerJoin(conditions, eq(conditions.id, vehicleConditions.conditionsId)),
);

export const vwTbVehicleConditions = pgView('vw_tb_vehicle_conditions').as((qb) =>
  qb.select({
    id: vehicles.id,
    vim: vehicles.vim,
    year: vehicles.year,
    make: vehicles.make,
    model: vehicles.model,
    trims: vehicles.trims,
    mileage: vehicles.mileage,
    fuelTypePrimary: vehicles.fuelTypePrimary,
    type: vehicles.type,
    note: vehicles.note,
    ownership: vehicles.ownership,
    title: vehicles.title,
    plate: vehicles.plate,
    companyId: vehicles.companyId,
    latitude: vehicles.latitude,
    longitude: vehicles.longitude,
    createdAt: vehicles.createdAt,
    updatedAt: vehicles.updatedAt,
    deletedAt: vehicles.deletedAt,
    conditionId: sql<number>`${conditions.id}`.as('condition_id'),
    conditionDescription: sql<string>`${conditions.description}`.as('condition_description'),
    conditionCreatedAt: sql<Date | null>`${vehicleConditions.createdAt}`.as('condition_created_at'),
    conditionDeletedAt: sql<Date | null>`${vehicleConditions.deletedAt}`.as('condition_deleted_at'),
    conditionEntityCreatedAt: sql<Date>`${conditions.createdAt}`.as('condition_entity_created_at'),
    conditionEntityDeletedAt: sql<Date | null>`${conditions.deletedAt}`.as('condition_entity_deleted_at'),
  })
    .from(vehicles)
    .leftJoin(vehicleConditions, eq(vehicleConditions.vehicleId, vehicles.id))
    .innerJoin(conditions, eq(conditions.id, vehicleConditions.conditionsId))
    .where(isNull(vehicleConditions.deletedAt)),
);

export const quoteOrigemType = pgEnum('quote_origem_type', ['online', 'app', 'phone']);
export const quoteStatus = pgEnum('quote_status', ['pending', 'processing', 'analysed']);

export const quotes = pgTable('tb_quotes', {
  id: integer('id').primaryKey().generatedByDefaultAsIdentity({ startWith: 10000 }),
  year: integer('year').notNull(),
  makeId: integer('make_id').notNull().references(() => makes.id),
  modelsId: integer('models_id').notNull().references(() => models.id),
  trimsId: integer('trims_id').references(() => trims.id),
  fullName: text('full_name').notNull(),
  zipCode: text('zip_code').notNull(),
  phone: text('phone').notNull(),
  description: text('description'),
  origemType: quoteOrigemType('origem_type'),
  status: quoteStatus('status'),
  value: numeric('value'),
  note: text('note'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  deletedAt: timestamp('deleted_at'),
});

export const vwTbQuotesAll = pgView('vw_tb_quotes_all').as((qb) =>
  qb.select({
    id: quotes.id,
    year: quotes.year,
    makeId: quotes.makeId,
    makeDescription: sql<string>`${makes.description}`.as('make_description'),
    modelsId: quotes.modelsId,
    modelDescription: sql<string>`${models.description}`.as('model_description'),
    trimsId: quotes.trimsId,
    trimDescription: sql<string>`${trims.description}`.as('trim_description'),
    fullName: quotes.fullName,
    zipCode: quotes.zipCode,
    phone: quotes.phone,
    description: quotes.description,
    origemType: quotes.origemType,
    status: quotes.status,
    value: quotes.value,
    note: quotes.note,
    createdAt: quotes.createdAt,
    makeCreatedAt: makes.createdAt,
    makeDeletedAt: makes.deletedAt,
    modelCreatedAt: models.createdAt,
    modelDeletedAt: models.deletedAt,
    trimCreatedAt: trims.createdAt,
    trimDeletedAt: trims.deletedAt,
  })
    .from(quotes)
    .innerJoin(makes, eq(quotes.makeId, makes.id))
    .innerJoin(models, eq(quotes.modelsId, models.id))
    .leftJoin(trims, eq(quotes.trimsId, trims.id)),
);

export const vwTbQuotes = pgView('vw_tb_quotes').as((qb) =>
  qb.select({
    id: quotes.id,
    year: quotes.year,
    makeId: quotes.makeId,
    makeDescription: sql<string>`${makes.description}`.as('make_description'),
    modelsId: quotes.modelsId,
    modelDescription: sql<string>`${models.description}`.as('model_description'),
    trimsId: quotes.trimsId,
    trimDescription: sql<string>`${trims.description}`.as('trim_description'),
    fullName: quotes.fullName,
    zipCode: quotes.zipCode,
    phone: quotes.phone,
    description: quotes.description,
    origemType: quotes.origemType,
    status: quotes.status,
    value: quotes.value,
    note: quotes.note,
    createdAt: quotes.createdAt,
    makeCreatedAt: makes.createdAt,
    makeDeletedAt: makes.deletedAt,
    modelCreatedAt: models.createdAt,
    modelDeletedAt: models.deletedAt,
    trimCreatedAt: trims.createdAt,
    trimDeletedAt: trims.deletedAt,
  })
    .from(quotes)
    .innerJoin(makes, eq(quotes.makeId, makes.id))
    .innerJoin(models, eq(quotes.modelsId, models.id))
    .leftJoin(trims, eq(quotes.trimsId, trims.id))
    .where(isNull(quotes.deletedAt)),
);

export const orders = pgTable('tb_orders', {
  id: integer('id').primaryKey().generatedByDefaultAsIdentity({ startWith: 20000 }),
  peopleId: integer('people_id').notNull().references(() => pessoas.id),
  quotesId: integer('quotes_id').references(() => quotes.id),
  cost: numeric('cost').notNull(),
  dtTowing: timestamp('dt_towing'),
  dtOpen: timestamp('dt_open').notNull().defaultNow(),
  dtProcessing: timestamp('dt_processing'),
  dtClosed: timestamp('dt_closed'),
});

export const vwTbQuotesTbOrdersAll = pgView('vw_tb_quotes_tb_orders_all').as((qb) =>
  qb.select({
    id: quotes.id,
    year: quotes.year,
    makeId: quotes.makeId,
    modelsId: quotes.modelsId,
    trimsId: quotes.trimsId,
    fullName: quotes.fullName,
    zipCode: quotes.zipCode,
    phone: quotes.phone,
    description: quotes.description,
    origemType: quotes.origemType,
    status: quotes.status,
    value: quotes.value,
    note: quotes.note,
    createdAt: quotes.createdAt,
    orderId: sql<number | null>`${orders.id}`.as('order_id'),
    peopleId: sql<number>`${pessoas.id}`.as('people_id'),
    peopleName: sql<string>`${pessoas.name}`.as('people_name'),
    cost: orders.cost,
    dtTowing: orders.dtTowing,
    dtOpen: orders.dtOpen,
    dtProcessing: orders.dtProcessing,
    dtClosed: orders.dtClosed,
  })
    .from(quotes)
    .leftJoin(orders, eq(orders.quotesId, quotes.id))
    .innerJoin(pessoas, eq(orders.peopleId, pessoas.id)),
);

export const vwTbQuotesTbOrders = pgView('vw_tb_quotes_tb_orders').as((qb) =>
  qb.select({
    id: quotes.id,
    year: quotes.year,
    makeId: quotes.makeId,
    modelsId: quotes.modelsId,
    trimsId: quotes.trimsId,
    fullName: quotes.fullName,
    zipCode: quotes.zipCode,
    phone: quotes.phone,
    description: quotes.description,
    origemType: quotes.origemType,
    status: quotes.status,
    value: quotes.value,
    note: quotes.note,
    createdAt: quotes.createdAt,
    orderId: sql<number | null>`${orders.id}`.as('order_id'),
    peopleId: sql<number>`${pessoas.id}`.as('people_id'),
    peopleName: sql<string>`${pessoas.name}`.as('people_name'),
    cost: orders.cost,
    dtTowing: orders.dtTowing,
    dtOpen: orders.dtOpen,
    dtProcessing: orders.dtProcessing,
    dtClosed: orders.dtClosed,
  })
    .from(quotes)
    .leftJoin(orders, eq(orders.quotesId, quotes.id))
    .innerJoin(pessoas, eq(orders.peopleId, pessoas.id))
    .where(isNull(orders.dtClosed)),
);

export const vwTbPeopleTbOrdersAll = pgView('vw_tb_people_tb_orders_all').as((qb) =>
  qb.select({
    id: pessoas.id,
    name: pessoas.name,
    zipcode: pessoas.zipcode,
    email: pessoas.email,
    note: pessoas.note,
    type: pessoas.type,
    companyId: pessoas.companyId,
    createdAt: pessoas.createdAt,
    updatedAt: pessoas.updatedAt,
    deletedAt: pessoas.deletedAt,
    orderId: sql<number | null>`${orders.id}`.as('order_id'),
    quotesId: orders.quotesId,
    cost: orders.cost,
    dtTowing: orders.dtTowing,
    dtOpen: orders.dtOpen,
    dtProcessing: orders.dtProcessing,
    dtClosed: orders.dtClosed,
  })
    .from(pessoas)
    .leftJoin(orders, eq(orders.peopleId, pessoas.id)),
);

export const vwTbPeopleTbOrders = pgView('vw_tb_people_tb_orders').as((qb) =>
  qb.select({
    id: pessoas.id,
    name: pessoas.name,
    zipcode: pessoas.zipcode,
    email: pessoas.email,
    note: pessoas.note,
    type: pessoas.type,
    companyId: pessoas.companyId,
    createdAt: pessoas.createdAt,
    updatedAt: pessoas.updatedAt,
    deletedAt: pessoas.deletedAt,
    orderId: sql<number | null>`${orders.id}`.as('order_id'),
    quotesId: orders.quotesId,
    cost: orders.cost,
    dtTowing: orders.dtTowing,
    dtOpen: orders.dtOpen,
    dtProcessing: orders.dtProcessing,
    dtClosed: orders.dtClosed,
  })
    .from(pessoas)
    .leftJoin(orders, eq(orders.peopleId, pessoas.id))
    .where(isNull(orders.dtClosed)),
);

export const ordersVehicles = pgTable('tb_orders_vehicles', {
  id: serial('id').primaryKey(),
  vehiclesId: integer('vehicles_id').notNull().references(() => vehicles.id),
  ordersId: integer('orders_id').notNull().references(() => orders.id),
  addressesId: integer('addresses_id').references(() => addresses.id),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  deletedAt: timestamp('deleted_at'),
});

export const vwTbQuotesTbOrdersVehiclesAll = pgView('vw_tb_quotes_tb_orders_vehicles_all').as((qb) =>
  qb.select({
    id: quotes.id,
    year: quotes.year,
    makeId: quotes.makeId,
    modelsId: quotes.modelsId,
    trimsId: quotes.trimsId,
    fullName: quotes.fullName,
    zipCode: quotes.zipCode,
    phone: quotes.phone,
    description: quotes.description,
    origemType: quotes.origemType,
    status: quotes.status,
    value: quotes.value,
    note: quotes.note,
    createdAt: quotes.createdAt,
    orderId: sql<number | null>`${orders.id}`.as('order_id'),
    peopleId: orders.peopleId,
    cost: orders.cost,
    dtTowing: orders.dtTowing,
    dtOpen: orders.dtOpen,
    dtProcessing: orders.dtProcessing,
    dtClosed: orders.dtClosed,
    orderVehicleId: sql<number>`${ordersVehicles.id}`.as('order_vehicle_id'),
    addressId: ordersVehicles.addressesId,
    orderVehicleCreatedAt: sql<Date>`${ordersVehicles.createdAt}`.as('order_vehicle_created_at'),
    orderVehicleDeletedAt: sql<Date | null>`${ordersVehicles.deletedAt}`.as('order_vehicle_deleted_at'),
    vehicleId: sql<number>`${vehicles.id}`.as('vehicle_id'),
    vehicleVim: sql<string>`${vehicles.vim}`.as('vehicle_vim'),
    vehicleYear: sql<number>`${vehicles.year}`.as('vehicle_year'),
    vehicleMake: sql<number>`${vehicles.make}`.as('vehicle_make'),
    vehicleModel: sql<number>`${vehicles.model}`.as('vehicle_model'),
    vehicleTrims: sql<number | null>`${vehicles.trims}`.as('vehicle_trims'),
    vehicleMileage: sql<number | null>`${vehicles.mileage}`.as('vehicle_mileage'),
    vehicleFuelTypePrimary: sql<string | null>`${vehicles.fuelTypePrimary}`.as('vehicle_fuel_type_primary'),
    vehicleType: sql<string | null>`${vehicles.type}`.as('vehicle_type'),
    vehicleNote: sql<string | null>`${vehicles.note}`.as('vehicle_note'),
    vehicleOwnership: sql<typeof vehicles.$inferSelect.ownership>`${vehicles.ownership}`.as('vehicle_ownership'),
    vehicleTitle: sql<typeof vehicles.$inferSelect.title>`${vehicles.title}`.as('vehicle_title'),
    vehiclePlate: sql<string | null>`${vehicles.plate}`.as('vehicle_plate'),
    vehicleCompanyId: sql<number>`${vehicles.companyId}`.as('vehicle_company_id'),
    vehicleLatitude: sql<string | null>`${vehicles.latitude}`.as('vehicle_latitude'),
    vehicleLongitude: sql<string | null>`${vehicles.longitude}`.as('vehicle_longitude'),
    vehicleCreatedAt: sql<Date>`${vehicles.createdAt}`.as('vehicle_created_at'),
    vehicleUpdatedAt: sql<Date | null>`${vehicles.updatedAt}`.as('vehicle_updated_at'),
    vehicleDeletedAt: sql<Date | null>`${vehicles.deletedAt}`.as('vehicle_deleted_at'),
  })
    .from(quotes)
    .leftJoin(orders, eq(orders.quotesId, quotes.id))
    .innerJoin(ordersVehicles, eq(ordersVehicles.ordersId, orders.id))
    .innerJoin(vehicles, eq(vehicles.id, ordersVehicles.vehiclesId)),
);

export const vwTbQuotesTbOrdersVehicles = pgView('vw_tb_quotes_tb_orders_vehicles').as((qb) =>
  qb.select({
    id: quotes.id,
    year: quotes.year,
    makeId: quotes.makeId,
    modelsId: quotes.modelsId,
    trimsId: quotes.trimsId,
    fullName: quotes.fullName,
    zipCode: quotes.zipCode,
    phone: quotes.phone,
    description: quotes.description,
    origemType: quotes.origemType,
    status: quotes.status,
    value: quotes.value,
    note: quotes.note,
    createdAt: quotes.createdAt,
    orderId: sql<number | null>`${orders.id}`.as('order_id'),
    peopleId: orders.peopleId,
    cost: orders.cost,
    dtTowing: orders.dtTowing,
    dtOpen: orders.dtOpen,
    dtProcessing: orders.dtProcessing,
    dtClosed: orders.dtClosed,
    orderVehicleId: sql<number>`${ordersVehicles.id}`.as('order_vehicle_id'),
    addressId: ordersVehicles.addressesId,
    orderVehicleCreatedAt: sql<Date>`${ordersVehicles.createdAt}`.as('order_vehicle_created_at'),
    orderVehicleDeletedAt: sql<Date | null>`${ordersVehicles.deletedAt}`.as('order_vehicle_deleted_at'),
    vehicleId: sql<number>`${vehicles.id}`.as('vehicle_id'),
    vehicleVim: sql<string>`${vehicles.vim}`.as('vehicle_vim'),
    vehicleYear: sql<number>`${vehicles.year}`.as('vehicle_year'),
    vehicleMake: sql<number>`${vehicles.make}`.as('vehicle_make'),
    vehicleModel: sql<number>`${vehicles.model}`.as('vehicle_model'),
    vehicleTrims: sql<number | null>`${vehicles.trims}`.as('vehicle_trims'),
    vehicleMileage: sql<number | null>`${vehicles.mileage}`.as('vehicle_mileage'),
    vehicleFuelTypePrimary: sql<string | null>`${vehicles.fuelTypePrimary}`.as('vehicle_fuel_type_primary'),
    vehicleType: sql<string | null>`${vehicles.type}`.as('vehicle_type'),
    vehicleNote: sql<string | null>`${vehicles.note}`.as('vehicle_note'),
    vehicleOwnership: sql<typeof vehicles.$inferSelect.ownership>`${vehicles.ownership}`.as('vehicle_ownership'),
    vehicleTitle: sql<typeof vehicles.$inferSelect.title>`${vehicles.title}`.as('vehicle_title'),
    vehiclePlate: sql<string | null>`${vehicles.plate}`.as('vehicle_plate'),
    vehicleCompanyId: sql<number>`${vehicles.companyId}`.as('vehicle_company_id'),
    vehicleLatitude: sql<string | null>`${vehicles.latitude}`.as('vehicle_latitude'),
    vehicleLongitude: sql<string | null>`${vehicles.longitude}`.as('vehicle_longitude'),
    vehicleCreatedAt: sql<Date>`${vehicles.createdAt}`.as('vehicle_created_at'),
    vehicleUpdatedAt: sql<Date | null>`${vehicles.updatedAt}`.as('vehicle_updated_at'),
    vehicleDeletedAt: sql<Date | null>`${vehicles.deletedAt}`.as('vehicle_deleted_at'),
  })
    .from(quotes)
    .leftJoin(orders, eq(orders.quotesId, quotes.id))
    .innerJoin(ordersVehicles, eq(ordersVehicles.ordersId, orders.id))
    .innerJoin(vehicles, eq(vehicles.id, ordersVehicles.vehiclesId))
    .where(isNull(ordersVehicles.deletedAt)),
);

export const vwTbPeopleTbOrdersVehiclesAll = pgView('vw_tb_people_tb_orders_vehicles_all').as((qb) =>
  qb.select({
    id: pessoas.id,
    name: pessoas.name,
    zipcode: pessoas.zipcode,
    email: pessoas.email,
    note: pessoas.note,
    type: pessoas.type,
    companyId: pessoas.companyId,
    createdAt: pessoas.createdAt,
    updatedAt: pessoas.updatedAt,
    deletedAt: pessoas.deletedAt,
    orderId: sql<number | null>`${orders.id}`.as('order_id'),
    quotesId: orders.quotesId,
    cost: orders.cost,
    dtTowing: orders.dtTowing,
    dtOpen: orders.dtOpen,
    dtProcessing: orders.dtProcessing,
    dtClosed: orders.dtClosed,
    orderVehicleId: sql<number>`${ordersVehicles.id}`.as('order_vehicle_id'),
    addressId: ordersVehicles.addressesId,
    orderVehicleCreatedAt: sql<Date>`${ordersVehicles.createdAt}`.as('order_vehicle_created_at'),
    orderVehicleDeletedAt: sql<Date | null>`${ordersVehicles.deletedAt}`.as('order_vehicle_deleted_at'),
    vehicleId: sql<number>`${vehicles.id}`.as('vehicle_id'),
    vehicleVim: sql<string>`${vehicles.vim}`.as('vehicle_vim'),
    vehicleYear: sql<number>`${vehicles.year}`.as('vehicle_year'),
    vehicleMake: sql<number>`${vehicles.make}`.as('vehicle_make'),
    vehicleModel: sql<number>`${vehicles.model}`.as('vehicle_model'),
    vehicleTrims: sql<number | null>`${vehicles.trims}`.as('vehicle_trims'),
    vehicleMileage: sql<number | null>`${vehicles.mileage}`.as('vehicle_mileage'),
    vehicleFuelTypePrimary: sql<string | null>`${vehicles.fuelTypePrimary}`.as('vehicle_fuel_type_primary'),
    vehicleType: sql<string | null>`${vehicles.type}`.as('vehicle_type'),
    vehicleNote: sql<string | null>`${vehicles.note}`.as('vehicle_note'),
    vehicleOwnership: sql<typeof vehicles.$inferSelect.ownership>`${vehicles.ownership}`.as('vehicle_ownership'),
    vehicleTitle: sql<typeof vehicles.$inferSelect.title>`${vehicles.title}`.as('vehicle_title'),
    vehiclePlate: sql<string | null>`${vehicles.plate}`.as('vehicle_plate'),
    vehicleCompanyId: sql<number>`${vehicles.companyId}`.as('vehicle_company_id'),
    vehicleLatitude: sql<string | null>`${vehicles.latitude}`.as('vehicle_latitude'),
    vehicleLongitude: sql<string | null>`${vehicles.longitude}`.as('vehicle_longitude'),
    vehicleCreatedAt: sql<Date>`${vehicles.createdAt}`.as('vehicle_created_at'),
    vehicleUpdatedAt: sql<Date | null>`${vehicles.updatedAt}`.as('vehicle_updated_at'),
    vehicleDeletedAt: sql<Date | null>`${vehicles.deletedAt}`.as('vehicle_deleted_at'),
  })
    .from(pessoas)
    .leftJoin(orders, eq(orders.peopleId, pessoas.id))
    .innerJoin(ordersVehicles, eq(ordersVehicles.ordersId, orders.id))
    .innerJoin(vehicles, eq(vehicles.id, ordersVehicles.vehiclesId)),
);

export const vwTbPeopleTbOrdersVehicles = pgView('vw_tb_people_tb_orders_vehicles').as((qb) =>
  qb.select({
    id: pessoas.id,
    name: pessoas.name,
    zipcode: pessoas.zipcode,
    email: pessoas.email,
    note: pessoas.note,
    type: pessoas.type,
    companyId: pessoas.companyId,
    createdAt: pessoas.createdAt,
    updatedAt: pessoas.updatedAt,
    deletedAt: pessoas.deletedAt,
    orderId: sql<number | null>`${orders.id}`.as('order_id'),
    quotesId: orders.quotesId,
    cost: orders.cost,
    dtTowing: orders.dtTowing,
    dtOpen: orders.dtOpen,
    dtProcessing: orders.dtProcessing,
    dtClosed: orders.dtClosed,
    orderVehicleId: sql<number>`${ordersVehicles.id}`.as('order_vehicle_id'),
    addressId: ordersVehicles.addressesId,
    orderVehicleCreatedAt: sql<Date>`${ordersVehicles.createdAt}`.as('order_vehicle_created_at'),
    orderVehicleDeletedAt: sql<Date | null>`${ordersVehicles.deletedAt}`.as('order_vehicle_deleted_at'),
    vehicleId: sql<number>`${vehicles.id}`.as('vehicle_id'),
    vehicleVim: sql<string>`${vehicles.vim}`.as('vehicle_vim'),
    vehicleYear: sql<number>`${vehicles.year}`.as('vehicle_year'),
    vehicleMake: sql<number>`${vehicles.make}`.as('vehicle_make'),
    vehicleModel: sql<number>`${vehicles.model}`.as('vehicle_model'),
    vehicleTrims: sql<number | null>`${vehicles.trims}`.as('vehicle_trims'),
    vehicleMileage: sql<number | null>`${vehicles.mileage}`.as('vehicle_mileage'),
    vehicleFuelTypePrimary: sql<string | null>`${vehicles.fuelTypePrimary}`.as('vehicle_fuel_type_primary'),
    vehicleType: sql<string | null>`${vehicles.type}`.as('vehicle_type'),
    vehicleNote: sql<string | null>`${vehicles.note}`.as('vehicle_note'),
    vehicleOwnership: sql<typeof vehicles.$inferSelect.ownership>`${vehicles.ownership}`.as('vehicle_ownership'),
    vehicleTitle: sql<typeof vehicles.$inferSelect.title>`${vehicles.title}`.as('vehicle_title'),
    vehiclePlate: sql<string | null>`${vehicles.plate}`.as('vehicle_plate'),
    vehicleCompanyId: sql<number>`${vehicles.companyId}`.as('vehicle_company_id'),
    vehicleLatitude: sql<string | null>`${vehicles.latitude}`.as('vehicle_latitude'),
    vehicleLongitude: sql<string | null>`${vehicles.longitude}`.as('vehicle_longitude'),
    vehicleCreatedAt: sql<Date>`${vehicles.createdAt}`.as('vehicle_created_at'),
    vehicleUpdatedAt: sql<Date | null>`${vehicles.updatedAt}`.as('vehicle_updated_at'),
    vehicleDeletedAt: sql<Date | null>`${vehicles.deletedAt}`.as('vehicle_deleted_at'),
  })
    .from(pessoas)
    .leftJoin(orders, eq(orders.peopleId, pessoas.id))
    .innerJoin(ordersVehicles, eq(ordersVehicles.ordersId, orders.id))
    .innerJoin(vehicles, eq(vehicles.id, ordersVehicles.vehiclesId))
    .where(isNull(ordersVehicles.deletedAt)),
);

export const quotesPhotos = pgTable('tb_quotes_photos', {
  id: serial('id').primaryKey(),
  quotesId: integer('quotes_id').references(() => quotes.id),
  vehicleId: integer('vehicle_id').references(() => vehicles.id),
  urlPhoto: text('url_photo').notNull(),
  type: text('type').notNull(),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  deletedAt: timestamp('deleted_at'),
});

export const vwTbQuotesPhotosAll = pgView('vw_tb_quotes_photos_all').as((qb) =>
  qb.select({
    id: quotes.id,
    year: quotes.year,
    makeId: quotes.makeId,
    modelsId: quotes.modelsId,
    trimsId: quotes.trimsId,
    fullName: quotes.fullName,
    zipCode: quotes.zipCode,
    phone: quotes.phone,
    description: quotes.description,
    origemType: quotes.origemType,
    status: quotes.status,
    value: quotes.value,
    note: quotes.note,
    createdAt: quotes.createdAt,
    photoId: sql<number | null>`${quotesPhotos.id}`.as('photo_id'),
    vehicleId: quotesPhotos.vehicleId,
    urlPhoto: quotesPhotos.urlPhoto,
    photoType: sql<string | null>`${quotesPhotos.type}`.as('photo_type'),
    photoCreatedAt: sql<Date | null>`${quotesPhotos.createdAt}`.as('photo_created_at'),
    photoDeletedAt: sql<Date | null>`${quotesPhotos.deletedAt}`.as('photo_deleted_at'),
  })
    .from(quotes)
    .leftJoin(quotesPhotos, eq(quotesPhotos.quotesId, quotes.id)),
);

export const vwTbQuotesPhotos = pgView('vw_tb_quotes_photos').as((qb) =>
  qb.select({
    id: quotes.id,
    year: quotes.year,
    makeId: quotes.makeId,
    modelsId: quotes.modelsId,
    trimsId: quotes.trimsId,
    fullName: quotes.fullName,
    zipCode: quotes.zipCode,
    phone: quotes.phone,
    description: quotes.description,
    origemType: quotes.origemType,
    status: quotes.status,
    value: quotes.value,
    note: quotes.note,
    createdAt: quotes.createdAt,
    photoId: sql<number | null>`${quotesPhotos.id}`.as('photo_id'),
    vehicleId: quotesPhotos.vehicleId,
    urlPhoto: quotesPhotos.urlPhoto,
    photoType: sql<string | null>`${quotesPhotos.type}`.as('photo_type'),
    photoCreatedAt: sql<Date | null>`${quotesPhotos.createdAt}`.as('photo_created_at'),
    photoDeletedAt: sql<Date | null>`${quotesPhotos.deletedAt}`.as('photo_deleted_at'),
  })
    .from(quotes)
    .leftJoin(quotesPhotos, eq(quotesPhotos.quotesId, quotes.id))
    .where(isNull(quotesPhotos.deletedAt)),
);

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  name: varchar('name', { length: 100 }),
  email: varchar('email', { length: 255 }).notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  role: varchar('role', { length: 20 }).notNull().default('member'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
  deletedAt: timestamp('deleted_at'),
});

export const companiesUsers = pgTable('tb_companies_users', {
  id: serial('id').primaryKey(),
  companiesId: integer('companies_id')
    .notNull()
    .references(() => companies.id),
  userId: integer('user_id')
    .notNull()
    .references(() => users.id),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  deletedAt: timestamp('deleted_at'),
});

export const vwTbCompaniesUsersAll = pgView('vw_tb_companies_users_all').as((qb) =>
  qb.select({
    id: companiesUsers.id,
    companiesId: sql<number>`${companies.id}`.as('companies_id'),
    companyName: sql<string>`${companies.name}`.as('company_name'),
    userId: companiesUsers.userId,
    userName: sql<string | null>`${users.name}`.as('user_name'),
    userEmail: sql<string | null>`${users.email}`.as('user_email'),
    createdAt: companiesUsers.createdAt,
    deletedAt: companiesUsers.deletedAt,
    companyCreatedAt: sql<Date>`${companies.createdAt}`.mapWith(companies.createdAt).as('company_created_at'),
    companyDeletedAt: sql<Date | null>`${companies.deletedAt}`.mapWith(companies.deletedAt).as('company_deleted_at'),
  })
    .from(companies)
    .leftJoin(companiesUsers, eq(companiesUsers.companiesId, companies.id))
    .leftJoin(users, eq(companiesUsers.userId, users.id)),
);

export const vwTbCompaniesUsers = pgView('vw_tb_companies_users').as((qb) =>
  qb.select({
    id: companiesUsers.id,
    companiesId: sql<number>`${companies.id}`.as('companies_id'),
    companyName: sql<string>`${companies.name}`.as('company_name'),
    userId: companiesUsers.userId,
    userName: sql<string | null>`${users.name}`.as('user_name'),
    userEmail: sql<string | null>`${users.email}`.as('user_email'),
    createdAt: companiesUsers.createdAt,
    deletedAt: companiesUsers.deletedAt,
    companyCreatedAt: sql<Date>`${companies.createdAt}`.mapWith(companies.createdAt).as('company_created_at'),
    companyDeletedAt: sql<Date | null>`${companies.deletedAt}`.mapWith(companies.deletedAt).as('company_deleted_at'),
  })
    .from(companies)
    .leftJoin(companiesUsers, eq(companiesUsers.companiesId, companies.id))
    .leftJoin(users, eq(companiesUsers.userId, users.id))
    .where(isNull(companiesUsers.deletedAt)),
);

export const companiesUsersMenus = pgTable('tb_companies_users_menus', {
  companyUsersId: integer('company_users_id')
    .notNull()
    .references(() => companiesUsers.id),
  menuId: integer('menu_id')
    .notNull()
    .references(() => menus.id),
  readOnly: boolean('read_only').notNull().default(false),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  deletedAt: timestamp('deleted_at'),
});

export const vwTbCompaniesUsersMenusAll = pgView('vw_tb_companies_users_menus_all').as((qb) =>
  qb.select({
    companyId: sql<number>`${companies.id}`.as('company_id'),
    companyName: sql<string>`${companies.name}`.as('company_name'),
    companyUsersId: sql<number | null>`${companiesUsers.id}`.as('company_users_id'),
    userId: companiesUsers.userId,
    createdAt: companiesUsers.createdAt,
    deletedAt: companiesUsers.deletedAt,
    menuId: sql<number>`${menus.id}`.as('menu_id'),
    menuName: sql<string>`${menus.name}`.as('menu_name'),
    menuUrl: sql<string | null>`${menus.url}`.as('menu_url'),
    parentMenuId: sql<number | null>`${menus.menuId}`.as('parent_menu_id'),
    readOnly: companiesUsersMenus.readOnly,
    companyCreatedAt: sql<Date>`${companies.createdAt}`.mapWith(companies.createdAt).as('company_created_at'),
    companyDeletedAt: sql<Date | null>`${companies.deletedAt}`.mapWith(companies.deletedAt).as('company_deleted_at'),
    menuCreatedAt: sql<Date>`${menus.createdAt}`.mapWith(menus.createdAt).as('menu_created_at'),
    menuDeletedAt: sql<Date | null>`${menus.deletedAt}`.mapWith(menus.deletedAt).as('menu_deleted_at'),
    companyUserMenuCreatedAt: sql<Date | null>`${companiesUsersMenus.createdAt}`.mapWith(companiesUsersMenus.createdAt).as('company_user_menu_created_at'),
    companyUserMenuDeletedAt: sql<Date | null>`${companiesUsersMenus.deletedAt}`.mapWith(companiesUsersMenus.deletedAt).as('company_user_menu_deleted_at'),
    menuKey: menus.menuKey,
    translationKey: menus.translationKey,
    icon: menus.icon,
    displayOrder: menus.displayOrder,
  })
    .from(companies)
    .leftJoin(companiesUsers, eq(companiesUsers.companiesId, companies.id))
    .leftJoin(companiesUsersMenus, eq(companiesUsersMenus.companyUsersId, companiesUsers.id))
    .innerJoin(menus, eq(menus.id, companiesUsersMenus.menuId)),
);

export const vwTbCompaniesUsersMenus = pgView('vw_tb_companies_users_menus').as((qb) =>
  qb.select({
    companyId: sql<number>`${companies.id}`.as('company_id'),
    companyName: sql<string>`${companies.name}`.as('company_name'),
    companyUsersId: sql<number | null>`${companiesUsers.id}`.as('company_users_id'),
    userId: companiesUsers.userId,
    createdAt: companiesUsers.createdAt,
    deletedAt: companiesUsers.deletedAt,
    menuId: sql<number>`${menus.id}`.as('menu_id'),
    menuName: sql<string>`${menus.name}`.as('menu_name'),
    menuUrl: sql<string | null>`${menus.url}`.as('menu_url'),
    parentMenuId: sql<number | null>`${menus.menuId}`.as('parent_menu_id'),
    readOnly: companiesUsersMenus.readOnly,
    companyCreatedAt: sql<Date>`${companies.createdAt}`.mapWith(companies.createdAt).as('company_created_at'),
    companyDeletedAt: sql<Date | null>`${companies.deletedAt}`.mapWith(companies.deletedAt).as('company_deleted_at'),
    menuCreatedAt: sql<Date>`${menus.createdAt}`.mapWith(menus.createdAt).as('menu_created_at'),
    menuDeletedAt: sql<Date | null>`${menus.deletedAt}`.mapWith(menus.deletedAt).as('menu_deleted_at'),
    companyUserMenuCreatedAt: sql<Date | null>`${companiesUsersMenus.createdAt}`.mapWith(companiesUsersMenus.createdAt).as('company_user_menu_created_at'),
    companyUserMenuDeletedAt: sql<Date | null>`${companiesUsersMenus.deletedAt}`.mapWith(companiesUsersMenus.deletedAt).as('company_user_menu_deleted_at'),
    menuKey: menus.menuKey,
    translationKey: menus.translationKey,
    icon: menus.icon,
    displayOrder: menus.displayOrder,
  })
    .from(companies)
    .leftJoin(companiesUsers, eq(companiesUsers.companiesId, companies.id))
    .leftJoin(companiesUsersMenus, eq(companiesUsersMenus.companyUsersId, companiesUsers.id))
    .innerJoin(menus, eq(menus.id, companiesUsersMenus.menuId))
    .where(isNull(companiesUsersMenus.deletedAt)),
);

export const teams = pgTable('teams', {
  id: serial('id').primaryKey(),
  name: varchar('name', { length: 100 }).notNull(),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
  stripeCustomerId: text('stripe_customer_id').unique(),
  stripeSubscriptionId: text('stripe_subscription_id').unique(),
  stripeProductId: text('stripe_product_id'),
  planName: varchar('plan_name', { length: 50 }),
  subscriptionStatus: varchar('subscription_status', { length: 20 }),
});

export const teamMembers = pgTable('team_members', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .notNull()
    .references(() => users.id),
  teamId: integer('team_id')
    .notNull()
    .references(() => teams.id),
  role: varchar('role', { length: 50 }).notNull(),
  joinedAt: timestamp('joined_at').notNull().defaultNow(),
});

export const activityLogs = pgTable('activity_logs', {
  id: serial('id').primaryKey(),
  teamId: integer('team_id')
    .notNull()
    .references(() => teams.id),
  userId: integer('user_id').references(() => users.id),
  action: text('action').notNull(),
  timestamp: timestamp('timestamp').notNull().defaultNow(),
  ipAddress: varchar('ip_address', { length: 45 }),
});

export const invitations = pgTable('invitations', {
  id: serial('id').primaryKey(),
  teamId: integer('team_id')
    .notNull()
    .references(() => teams.id),
  email: varchar('email', { length: 255 }).notNull(),
  role: varchar('role', { length: 50 }).notNull(),
  invitedBy: integer('invited_by')
    .notNull()
    .references(() => users.id),
  invitedAt: timestamp('invited_at').notNull().defaultNow(),
  status: varchar('status', { length: 20 }).notNull().default('pending'),
});

export const teamsRelations = relations(teams, ({ many }) => ({
  teamMembers: many(teamMembers),
  activityLogs: many(activityLogs),
  invitations: many(invitations),
}));

export const usersRelations = relations(users, ({ many }) => ({
  teamMembers: many(teamMembers),
  invitationsSent: many(invitations),
}));

export const invitationsRelations = relations(invitations, ({ one }) => ({
  team: one(teams, {
    fields: [invitations.teamId],
    references: [teams.id],
  }),
  invitedBy: one(users, {
    fields: [invitations.invitedBy],
    references: [users.id],
  }),
}));

export const teamMembersRelations = relations(teamMembers, ({ one }) => ({
  user: one(users, {
    fields: [teamMembers.userId],
    references: [users.id],
  }),
  team: one(teams, {
    fields: [teamMembers.teamId],
    references: [teams.id],
  }),
}));

export const activityLogsRelations = relations(activityLogs, ({ one }) => ({
  team: one(teams, {
    fields: [activityLogs.teamId],
    references: [teams.id],
  }),
  user: one(users, {
    fields: [activityLogs.userId],
    references: [users.id],
  }),
}));

export type Company = typeof companies.$inferSelect;
export type NewCompany = typeof companies.$inferInsert;
export type Address = typeof addresses.$inferSelect;
export type NewAddress = typeof addresses.$inferInsert;
export type Pessoa = typeof pessoas.$inferSelect;
export type NewPessoa = typeof pessoas.$inferInsert;
export type PeopleAddress = typeof peopleAddresses.$inferSelect;
export type NewPeopleAddress = typeof peopleAddresses.$inferInsert;
export type CompanyUser = typeof companiesUsers.$inferSelect;
export type NewCompanyUser = typeof companiesUsers.$inferInsert;
export type CompanyUserMenu = typeof companiesUsersMenus.$inferSelect;
export type NewCompanyUserMenu = typeof companiesUsersMenus.$inferInsert;
export type Menu = typeof menus.$inferSelect;
export type NewMenu = typeof menus.$inferInsert;
export type Make = typeof makes.$inferSelect;
export type NewMake = typeof makes.$inferInsert;
export type Model = typeof models.$inferSelect;
export type NewModel = typeof models.$inferInsert;
export type Trim = typeof trims.$inferSelect;
export type NewTrim = typeof trims.$inferInsert;
export type Condition = typeof conditions.$inferSelect;
export type NewCondition = typeof conditions.$inferInsert;
export type Vehicle = typeof vehicles.$inferSelect;
export type NewVehicle = typeof vehicles.$inferInsert;
export type VehicleCondition = typeof vehicleConditions.$inferSelect;
export type NewVehicleCondition = typeof vehicleConditions.$inferInsert;
export type Quote = typeof quotes.$inferSelect;
export type NewQuote = typeof quotes.$inferInsert;
export type Order = typeof orders.$inferSelect;
export type NewOrder = typeof orders.$inferInsert;
export type OrderVehicle = typeof ordersVehicles.$inferSelect;
export type NewOrderVehicle = typeof ordersVehicles.$inferInsert;
export type QuotePhoto = typeof quotesPhotos.$inferSelect;
export type NewQuotePhoto = typeof quotesPhotos.$inferInsert;
export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
export type Team = typeof teams.$inferSelect;
export type NewTeam = typeof teams.$inferInsert;
export type TeamMember = typeof teamMembers.$inferSelect;
export type NewTeamMember = typeof teamMembers.$inferInsert;
export type ActivityLog = typeof activityLogs.$inferSelect;
export type NewActivityLog = typeof activityLogs.$inferInsert;
export type Invitation = typeof invitations.$inferSelect;
export type NewInvitation = typeof invitations.$inferInsert;
export type TeamDataWithMembers = Team & {
  teamMembers: (TeamMember & {
    user: Pick<User, 'id' | 'name' | 'email'>;
  })[];
};

export enum ActivityType {
  SIGN_UP = 'SIGN_UP',
  SIGN_IN = 'SIGN_IN',
  SIGN_OUT = 'SIGN_OUT',
  UPDATE_PASSWORD = 'UPDATE_PASSWORD',
  DELETE_ACCOUNT = 'DELETE_ACCOUNT',
  UPDATE_ACCOUNT = 'UPDATE_ACCOUNT',
  CREATE_TEAM = 'CREATE_TEAM',
  REMOVE_TEAM_MEMBER = 'REMOVE_TEAM_MEMBER',
  INVITE_TEAM_MEMBER = 'INVITE_TEAM_MEMBER',
  ACCEPT_INVITATION = 'ACCEPT_INVITATION',
}
