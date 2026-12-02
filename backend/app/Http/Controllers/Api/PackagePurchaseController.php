<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\PackagePurchase;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class PackagePurchaseController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = PackagePurchase::with([
            'organization:id,name,email',
            'package:id,name',
            'walletTransaction',
        ]);

        if ($request->filled('organization_id')) {
            $query->where(
                'organization_id',
                $request->organization_id
            );
        }

        if ($request->filled('status')) {
            $query->where('status', $request->status);
        }

        if ($request->filled('search')) {
            $search = $request->search;

            $query->where(function ($q) use ($search) {
                $q->where('package_name', 'like', "%{$search}%")
                    ->orWhereHas('organization', function ($orgQuery) use ($search) {
                        $orgQuery->where('name', 'like', "%{$search}%");
                    });
            });
        }

        if ($request->filled('from_date')) {
            $query->whereDate('created_at', '>=', $request->from_date);
        }

        if ($request->filled('to_date')) {
            $query->whereDate('created_at', '<=', $request->to_date);
        }

        $perPage = min(
            max((int) $request->input('per_page', 15), 1),
            100
        );

        $purchases = $query
            ->latest()
            ->paginate($perPage);

        return response()->json($purchases);
    }

    public function show(int $id): JsonResponse
    {
        $purchase = PackagePurchase::with([
            'organization',
            'package',
            'walletTransaction.wallet',
        ])->findOrFail($id);

        return response()->json([
            'purchase' => $purchase,
        ]);
    }
}