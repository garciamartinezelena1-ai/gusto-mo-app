-- New notification type: someone left you a review.
alter type public.notif_type add value if not exists 'new_review';
